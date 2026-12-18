// MUSIC 页面：用 ABC notation 写片段，点播放先转成 MIDI，再交给 webaudio-tinysynth 合成。
//
// 两个第三方库各管一件事，互不依赖（见 index.html 里的 <script>）：
//   abcjs      把 ABC 画成五线谱，并转成标准 MIDI 文件字节（ABCJS.synth.getMidiFile）
//   TinySynth  读入 MIDI 字节播放（loadMIDI / playMIDI），自带音色、循环、播放进度
// 所以「播放」= ABC → MIDI → 合成器，不需要预先生成 mp3 存仓库。
//
// 数据：MUSICS 每项 { name, date?, slug?, desc?, program?, abc }。
// date 会拼在标题后面显示成「name (date)」；slug 是标题锚点的 id（缺省从 name 里捏）。
// 乐谱不在这里画 —— abcjs 的 responsive 要量容器宽度，
// 而 render() 返回的节点此刻还没挂进文档，统一放到 mountMusic 里渲染。

const MUSICS = [
    {
        name: 'Secert Library',
        date: "2026-12-01",
        slug: 'secret-library',
        desc: `在 [弹 November](https://t.me/trdthg_group/300) 时用的 open-D 调弦，按照其他曲子的指法弹出来的，感觉听起来还可以，记录一下
虽然音色叫做 Echo, 但是听起来像钟一样
        `,
        program: 102,
        abc: `X:1
M:4/4
L:1/4
Q:1/4=100
K:C
V:1
^A,/2 C/2 [DB,,]/2 G,/2 F [G,,A,]/2 C/2 F [^A, G,,],
^A,/2 B,/2 [C,D]/2 G,/2 [F,A,,] G,/2 C/2 [^A, G,,]
`
    },
    {
        name: '小小阴森片段',
        date: "2026-09-20",
        slug: 'stardew-creepy',
        desc: '模仿星露谷 overture 的左手和弦随便摁出来的',
        program: 38,
        abc: `X:1
M:3/4
L:1/8
Q:1/4=76
K:Ebm clef=bass
F, B, D F D =C | F, C E F E C | E, A, C E C A, | E, G, B, D B, G, |`
    },
    {
        name: '生日快乐 😈',
        date: "2026-09-20",
        slug: 'birthday',
        desc: '提前祝您生日快乐！',
        program: 97,   // GM 97 = FX 2 (soundtrack)
        abc: `X:1
M:3/4
L:1/4
Q:1/4=120
K:C
G/2 G/2 A G C' B | G/2 G/2 A G D' C' |
G/2 G/2 g e c B A | f/2 f/2 e c d c |`
    },
];

const INTRO = `
# MUSIC

会放一些我临时起意的音乐片段。谱子用 [ABC notation](https://abcnotation.com/) 写，页面加载时用 [abcjs](https://www.abcjs.net/) 画成五线谱；点播放会先把 ABC 转成 MIDI，, 再交给 [webaudio-tinysynth](https://github.com/g200kg/webaudio-tinysynth) 合成，不会保存 mp3。
- 也许之后还会有其他的语法
- 还有其他的合成器音色

注意：苹果手机播放没声音可能是开了勿扰模式

2026-12-01 这个记谱写和弦好混乱啊，晕
`;

const CUSTOM_DEFAULT_ABC = `X:1
M:4/4
L:1/4
Q:1/4=100
K:C
C D E F | G A B c |`;

// —— 乐谱渲染 ——
// ABC 源码挂在 data-abc 上，mountMusic 只要扫 .music-score 就行，不用回传控制器。
// 标题由外层 <h2> 负责，所以 ABC 里不写 T:，渲染时也用 ariaLabel:'' 让 abcjs 别插 <title>。

// 画谱。同一个容器可以重复调用（编辑后重画）：先清空再让 abcjs 画进去
function renderScore(el) {
    if (!el || !el.isConnected) return;
    el.replaceChildren();
    try {
        ABCJS.renderAbc(el, el.dataset.abc, { responsive: 'resize', ariaLabel: '' });
    } catch (err) {
        el.textContent = `乐谱渲染失败：${err.message}`;
    }
}

function mountMusic({ content, scope }) {
    content.querySelectorAll('.music-score').forEach(renderScore);
    // 离开 MUSIC 页：立刻停掉音频和进度轮询（以前是靠 sync() 发现节点断了才停）
    scope.effect(() => () => {
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        if (synth) { try { synth.stopMIDI(); } catch (err) { console.error(err); } }
        loaded = null;
        current = null;
    });
}

// —— 播放 ——
// TinySynth 一次只能播一首，所以整页共用一个实例 + 一个「当前卡片」指针。

let synth = null;        // 首次点播放时才创建：AudioContext 要用户手势之后才允许出声
let loaded = null;       // synth 里当前装的是哪个 player 的 MIDI（换歌时要重新 loadMIDI）
let current = null;      // 正在播放的 player（暂停 / 播完 / 离开页面时置空）
let pollTimer = null;    // 进度轮询

function ensureSynth() {
    if (!synth) synth = new WebAudioTinySynth({ quality: 1, voices: 32 });
    if (synth.actx.state === 'suspended') synth.actx.resume();
    return synth;
}

// TinySynth 的 stopMIDI() / loadMIDI() 内部都是直接 oscillator.stop() 硬切正在发声的振荡器，
// 波形从非零振幅被截断就是暂停时那声「啪」。统一先花 ~20ms 把总音量斜坡降到 0，
// 等彻底没声了再执行 action（stopMIDI / loadMIDI），完事把音量恢复。
// fadeToken 用来作废「已经排好队、但中间又被新操作覆盖」的淡出。
let fadeToken = 0;

function withFadeOut(s, action) {
    const gain = s?.out?.gain;
    if (!gain || !s.actx) { action(); return; }

    const t = s.actx.currentTime;
    const vol = s.masterVol;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(vol, t);
    gain.linearRampToValueAtTime(0, t + 0.02);

    const mine = ++fadeToken;
    setTimeout(() => {
        if (mine !== fadeToken) return;   // 这中间又开始播了，本次作废
        action();
        gain.cancelScheduledValues(s.actx.currentTime);
        gain.setValueAtTime(vol, s.actx.currentTime);
    }, 30);
}

// 立即把总音量恢复到正常值（取消可能还在进行的淡出）
function restoreVolume(s) {
    const gain = s?.out?.gain;
    if (!gain || !s.actx) return;
    gain.cancelScheduledValues(s.actx.currentTime);
    gain.setValueAtTime(s.masterVol, s.actx.currentTime);
}

// tick → 秒的换算系数：timebase（每四分音符 tick 数）+ 曲首 tempo。
// ABC 生成的曲子 tempo 基本恒定，用它估个时长给进度条显示就够了。
function midiSecondsPerTick(bytes) {
    const timebase = (bytes[12] << 8) | bytes[13];
    let tempo = 500000;   // 没写 tempo 就是 120 BPM
    for (let i = 0; i + 5 < bytes.length; i++) {
        if (bytes[i] === 0xff && bytes[i + 1] === 0x51 && bytes[i + 2] === 0x03) {
            tempo = (bytes[i + 3] << 16) | (bytes[i + 4] << 8) | bytes[i + 5];
            break;
        }
    }
    return tempo / 1e6 / (timebase || 480);
}

const fmtTime = sec => {
    sec = Math.max(0, Math.round(sec));
    return `${String((sec / 60) | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
};

function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
        if (!current) { clearInterval(pollTimer); pollTimer = null; return; }
        current.sync();
    }, 100);
}

// 片段之间的分割线：+---+---+... 一直重复，靠 CSS overflow:hidden 裁掉超出宽度的部分，
// 所以不管屏幕多宽都刚好铺满一行，也不会被 word-wrap 从中间折断。
function musicDivider() {
    return html`<div class="music-divider" aria-hidden="true">${'+---'.repeat(120)}+</div>`;
}

// GM 音色表：abcjs 自带 0–127 的名字（下划线命名），按 GM 家族每 8 个一组做成 optgroup。
// 播放实际用的是 TinySynth 的同号音色，两边都是标准 GM 编号，能对上。
const GM_FAMILIES = [
    'Piano', 'Chromatic Percussion', 'Organ', 'Guitar', 'Bass', 'Strings',
    'Ensemble', 'Brass', 'Reed', 'Pipe', 'Synth Lead', 'Synth Pad',
    'Synth Effects', 'Ethnic', 'Percussive', 'Sound Effects',
];
const prettyProgram = s => s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

function buildProgramSelect(selected) {
    const names = ABCJS.synth.instrumentIndexToName;
    const sel = html`
        <select class="music-program" title="播放音色">
            ${GM_FAMILIES.map((fam, g) => html`
                <optgroup label=${fam}>
                    ${Array.from({ length: 8 }, (_, k) => {
                        const n = g * 8 + k;
                        return html`<option value=${n}>${n} ${prettyProgram(names[n])}</option>`;
                    })}
                </optgroup>`)}
        </select>`;
    sel.value = String(selected);
    return sel;
}

// —— 下载（现场渲染）——
// 站点不存音频文件：点下载时把这首从头播一遍，同时从合成器输出抓流（录制期间喇叭静音），
// 拿到 PCM 后再编码。两个编码器都很大，按需从 CDN 加载：
//   MP3       lamejs（~150KB）
//   Ogg/Opus  @audio/encode-opus（libopus wasm + 自带 Ogg muxer；Telegram 能直接当语音播放）

const CDN = {
    lame: 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js',
    opus: 'https://cdn.jsdelivr.net/npm/@audio/encode-opus@1.3.2/+esm',
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

let capturing = false;          // 同一时间只允许一个下载任务（合成器只有一个）
let lamePromise = null;
let opusPromise = null;

function loadLame() {
    if (window.lamejs) return Promise.resolve(window.lamejs);
    if (!lamePromise) {
        lamePromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = CDN.lame;
            script.onload = () => resolve(window.lamejs);
            script.onerror = () => reject(new Error('MP3 编码器加载失败（CDN 不通？）'));
            document.head.append(script);
        });
    }
    return lamePromise;
}

function loadOpusEncoder() {
    if (!opusPromise) {
        opusPromise = import(CDN.opus).catch(err => { opusPromise = null; throw err; });
    }
    return opusPromise;
}

// 把 player 从头播一遍，录成 webm/opus，再解回单声道 44.1k PCM
// （lamejs 只认 32/44.1/48k，Opus 编码器内部会再重采样到 48k）
async function renderPcm(player, onProgress) {
    const s = ensureSynth();

    // 先把正在播的停下来（淡出，别在静音之前先「啪」一声）
    if (current) current.stopUI();
    await new Promise(resolve => withFadeOut(s, () => { s.stopMIDI(); resolve(); }));

    if (!player.midi) player.build();
    s.loadMIDI(player.midi);
    player.duration = s.getPlayStatus().maxTick * player.spTick;

    const streamDest = s.actx.createMediaStreamDestination();
    const chunks = [];
    let rec = null;
    s.comp.connect(streamDest);
    s.comp.disconnect(s.actx.destination);   // 录制期间静音，别在页面上再放一遍

    try {
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';
        rec = new MediaRecorder(streamDest.stream, { mimeType: mime, audioBitsPerSecond: 128000 });
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        const stopped = new Promise(resolve => { rec.onstop = resolve; });
        rec.start(50);

        s.locateMIDI(0);
        s.playMIDI();

        const t0 = performance.now();
        await new Promise(resolve => {
            const timer = setInterval(() => {
                const st = s.getPlayStatus();
                if (onProgress) onProgress(st);
                // 播完（play=false 且已经开播一会儿）或页面被路由切走就收尾
                if (!player.node.isConnected || (!st.play && performance.now() - t0 > 800)) {
                    clearInterval(timer);
                    resolve();
                }
            }, 100);
        });
        await sleep(400);   // 尾音，别把最后一个和弦掐掉
        rec.stop();
        await stopped;
    } finally {
        if (rec && rec.state !== 'inactive') rec.stop();
        s.comp.disconnect(streamDest);
        s.comp.connect(s.actx.destination);   // 恢复出声
        s.stopMIDI();
        loaded = null;   // 下次点播放重新 load，从头开始
        current = null;
        player.stopUI();
    }

    const blob = new Blob(chunks, { type: rec.mimeType });
    const buf = await s.actx.decodeAudioData(await blob.arrayBuffer());

    const mono = new Float32Array(buf.length);
    if (buf.numberOfChannels > 1) {
        const a = buf.getChannelData(0), b = buf.getChannelData(1);
        for (let i = 0; i < buf.length; i++) mono[i] = (a[i] + b[i]) / 2;
    } else {
        mono.set(buf.getChannelData(0));
    }

    const RATE = 44100;
    const off = new OfflineAudioContext(1, Math.max(1, Math.round(mono.length * RATE / buf.sampleRate)), RATE);
    const src = off.createBufferSource();
    const buf44 = off.createBuffer(1, mono.length, buf.sampleRate);
    buf44.copyToChannel(mono, 0);
    src.buffer = buf44;
    src.connect(off.destination);
    src.start();
    return (await off.startRendering()).getChannelData(0);
}

async function encodeMp3(pcm, sampleRate) {
    const lame = await loadLame();
    const enc = new lame.Mp3Encoder(1, sampleRate, 128);
    const int16 = new Int16Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
        int16[i] = Math.max(-1, Math.min(1, pcm[i])) * 32767;
    }
    const parts = [];
    for (let i = 0; i < int16.length; i += 1152) {
        const out = enc.encodeBuffer(int16.subarray(i, i + 1152));
        if (out.length) parts.push(new Int8Array(out));
    }
    const tail = enc.flush();
    if (tail.length) parts.push(new Int8Array(tail));
    return new Blob(parts, { type: 'audio/mpeg' });
}

async function encodeOggOpus(pcm, sampleRate, title) {
    const { default: oggOpus } = await loadOpusEncoder();
    const enc = await oggOpus({
        sampleRate,
        channels: 1,
        bitrate: 96,
        // 只写 TITLE：Telegram 的音频条是「ARTIST - TITLE」顺序，写了 artist 就会变成
        // 「呼呼大睡 - 曲名」。想要「曲名 - 作者」只能把两个字段对调（语义会反，别的播放器会读错），
        // 所以这里干脆只留曲名，让标题排在最前面。
        meta: { title },
    });
    const pages = [enc.encode([pcm]), enc.flush()];
    enc.free();
    return new Blob(pages, { type: 'audio/ogg' });
}

function saveBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// 标题锚点：数据里写了 slug 就用（分享链接更干净），没写就从名字里捏一个。
// 前缀 music- 是为了不跟站内其他 id 撞。
function musicAnchorId({ name, slug }, index) {
    const base = slug || name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').toLowerCase();
    return 'music-' + (base || 'track-' + (index + 1));
}

function createMusicPlayer({ name, date, desc, abc, program = 0, anchorId, href }) {
    const score = html`<div class="music-score" data-abc=${abc}></div>`;
    const playBtn = html`<button class="music-play" type="button">Play</button>`;
    const sheetBtn = html`<button class="music-sheet" type="button">Sheet</button>`;
    const bar = html`<input class="music-progress" type="range" min="0" max="1000" value="0" step="1" disabled />`;
    const timeEl = html`<span class="music-time">00:00 / 00:00</span>`;
    const programSel = buildProgramSelect(program);
    const status = html`<p class="music-status"></p>`;
    const dlMp3 = html`<button class="music-dl" type="button" title="现场渲染并下载 MP3">MP3</button>`;
    const dlOpus = html`<button class="music-dl" type="button" title="现场渲染并下载 Ogg/Opus（Telegram 可直接当语音播放）">OPUS</button>`;
    const dlStatus = html`<span class="music-dl-status"></span>`;
    const input = html`<textarea class="music-input" spellcheck="false" value=${abc}></textarea>`;
    const resetBtn = html`<button class="music-reset" type="button">Reset</button>`;
    const source = html`
        <div class="music-source" hidden>
            ${input}
            <div class="music-row">
                ${resetBtn}
                <span class="music-edit-hint">改 ABC 会自动重新画谱</span>
            </div>
        </div>`;

    const node = html`
        <article class="music-card" id=${anchorId}>
            <div class="music-head">
                <h2 class="music-title">
                    <a class="music-anchor" href=${href({ page: 'music' }) + '#' + encodeURIComponent(anchorId)}
                       title="这首歌的锚点链接">${name}${date && [' ', html`<span class="music-date">(${date})</span>`]}<span class="music-anchor-mark" aria-hidden="true">#</span></a>
                </h2>
                ${desc && html`<p class="music-desc">${renderMD(desc)}</p>`}
            </div>
            <div class="music-score-wrap" aria-hidden="true">${score}</div>
            <div class="music-row">
                ${playBtn}
                ${sheetBtn}
                ${dlMp3}
                ${dlOpus}
                ${dlStatus}
                ${bar}
                ${timeEl}
                ${programSel}
            </div>
            ${status}
            ${source}
        </article>`;

    // sheet 按钮：展开 / 收起可编辑的 ABC 源码
    sheetBtn.addEventListener('click', () => { source.hidden = !source.hidden; });

    // 改 ABC：防抖 300ms，实时重画谱子；正在播的话按新谱从原位续上
    let editTimer = null;
    const applyEdit = () => {
        const next = input.value.trim();
        if (!next || next === player.abc) return;
        player.abc = next;
        score.dataset.abc = next;
        renderScore(score);
        player.reloadIfPlaying();
    };
    input.addEventListener('input', () => {
        clearTimeout(editTimer);
        editTimer = setTimeout(applyEdit, 300);
    });
    resetBtn.addEventListener('click', () => {
        clearTimeout(editTimer);
        input.value = abc;   // 回到最初的 ABC
        applyEdit();
    });

    const player = {
        node,
        abc,             // 当前 ABC（Sheet 面板里可编辑）
        program,         // GM 音色号（下拉框选的就是它）
        midi: null,      // ABC 转出来的 MIDI 字节（Uint8Array）
        spTick: 0,       // 每 tick 多少秒
        duration: 0,

        // 按当前 abc / program 生成 MIDI 字节（覆盖缓存）
        build() {
            player.midi = ABCJS.synth.getMidiFile(player.abc, { midiOutputType: 'binary', program: player.program })[0];
            player.spTick = midiSecondsPerTick(player.midi);
        },

        // 只复位 UI，不碰合成器
        stopUI() {
            if (current === player) current = null;
            bar.disabled = true;
            playBtn.textContent = 'Play';
        },

        // 从头播，或从暂停处继续
        play() {
            const s = ensureSynth();

            const start = () => {
                if (!node.isConnected) return;   // 淡出这 30ms 里页面被路由切走了
                try {
                    if (loaded !== player || !player.midi) {
                        if (!player.midi) player.build();
                        s.loadMIDI(player.midi);
                        loaded = player;
                        player.duration = s.getPlayStatus().maxTick * player.spTick;
                    }
                } catch (err) {
                    status.textContent = `Error: ${err.message}`;
                    return;
                }
                status.textContent = '';
                s.playMIDI();   // playTick 没到末尾就是续播，到了就从头
                current = player;
                bar.disabled = false;
                playBtn.textContent = 'Stop';
                startPolling();
                player.sync();
            };

            if (current && current !== player) {
                // 切歌：上一首先淡出，等没声音了再 load（loadMIDI 内部也会 stopMIDI 硬切）
                current.stopUI();
                withFadeOut(s, start);
            } else {
                // 续播 / 首次：作废还挂着的淡出，恢复音量后直接开始
                fadeToken++;
                restoreVolume(s);
                start();
            }
        },

        // 谱子/音色变了：作废缓存；正在播的话淡出 → 重新生成 → 从原位续上
        reloadIfPlaying() {
            player.midi = null;
            player.dlCache = null;   // 音色/谱子变了，之前录的下载文件作废
            if (current !== player) return;   // 没在播：下次 play() 自然用新内容/新音色
            const tick = synth.getPlayStatus().curTick;
            withFadeOut(synth, () => {
                if (!node.isConnected) return;
                try {
                    player.build();
                    synth.loadMIDI(player.midi);
                    loaded = player;
                    player.duration = synth.getPlayStatus().maxTick * player.spTick;
                } catch (err) {
                    status.textContent = `Error: ${err.message}`;
                    return;
                }
                synth.locateMIDI(tick);   // 回到改动前的位置
                synth.playMIDI();
                player.sync();
            });
        },

        setProgram(n) {
            if (player.program === n) return;
            player.program = n;
            player.reloadIfPlaying();
        },

        // 暂停：淡出后再停，避开 stopMIDI 的硬切爆音
        pause() {
            player.stopUI();
            withFadeOut(synth, () => synth.stopMIDI());
        },

        // 轮询回调：刷进度条，顺带处理「播完了」和「页面被路由切走了」
        sync() {
            if (current !== player) return;
            if (!node.isConnected) { player.pause(); loaded = null; return; }   // 离开 MUSIC 页，别再出声
            const st = synth.getPlayStatus();
            bar.value = st.maxTick ? (st.curTick / st.maxTick) * 1000 : 0;
            timeEl.textContent = `${fmtTime(st.curTick * player.spTick)} / ${fmtTime(player.duration)}`;
            if (!st.play) player.stopUI();   // 自然播完：noteOff 都发出去了，让尾音自己衰减，不硬停
        },
    };

    playBtn.addEventListener('click', () => {
        if (capturing) return;   // 正在录制，别插一脚
        if (current === player) player.pause();
        else player.play();
    });

    // 下载：录一遍 → 转码 → 触发浏览器下载
    // 缓存：同一份「音色 + 谱子」录过一次就不再录，第二次点另一个格式只做编码（很快）
    async function download(format) {
        if (capturing) return;
        const btn = format === 'mp3' ? dlMp3 : dlOpus;
        const key = player.program + '|' + player.abc;
        const cached = player.dlCache && player.dlCache.key === key ? player.dlCache[format] : null;
        if (cached) {
            saveBlob(cached, downloadName(format));
            return;
        }

        capturing = true;
        btn.disabled = true;
        const label = btn.textContent;
        try {
            const one = player.dlCache && player.dlCache.key === key ? player.dlCache.pcm : null;
            const pcm = one || await renderPcm(player, st => {
                const done = st.curTick * player.spTick;
                btn.textContent = `录制 ${done.toFixed(1)}s`;
                dlStatus.textContent = player.duration
                    ? `录制中 ${done.toFixed(1)} / ${player.duration.toFixed(1)}s`
                    : `录制中 ${done.toFixed(1)}s`;
            });

            dlStatus.textContent = '编码中…';
            const title = `${name}${date ? ' (' + date + ')' : ''}`;
            const blob = format === 'mp3'
                ? await encodeMp3(pcm, 44100)
                : await encodeOggOpus(pcm, 44100, title);

            player.dlCache = Object.assign(player.dlCache && player.dlCache.key === key ? player.dlCache : {}, { key, pcm });
            player.dlCache[format] = blob;

            saveBlob(blob, downloadName(format));
            dlStatus.textContent = '已下载';
            setTimeout(() => { if (dlStatus.textContent === '已下载') dlStatus.textContent = ''; }, 2000);
        } catch (err) {
            dlStatus.textContent = `下载失败：${err.message}`;
        } finally {
            btn.disabled = false;
            btn.textContent = label;
            capturing = false;
        }
    }

    function downloadName(format) {
        const base = (anchorId || 'music').replace(/^music-/, '');
        return `${base}.${format === 'mp3' ? 'mp3' : 'ogg'}`;
    }

    dlMp3.addEventListener('click', () => download('mp3'));
    dlOpus.addEventListener('click', () => download('ogg'));

    programSel.addEventListener('change', () => player.setProgram(Number(programSel.value)));

    // 拖动进度条 = 跳到对应 tick；TinySynth 会在播放中重新定位并继续
    bar.addEventListener('input', () => {
        if (current !== player) return;
        const st = synth.getPlayStatus();
        synth.locateMIDI((bar.value / 1000) * st.maxTick);
        player.sync();
    });

    return player;
}

function renderMusic(route, { href }) {
    const container = html`
        <div class="music-page">
            <style>
                /* MUSIC 页局部样式：选择器都限定在 .music-page 下 */
                .music-page .music-card { margin: 1em 0; }
                /* 标题锚点：滚过来时给 sticky 导航让位；"#" 平时藏起来，hover / 跳转过来时显示 */
                .music-page .music-card { scroll-margin-top: 2.6em; }
                .music-page .music-anchor { color: inherit; text-decoration: none; }
                /* 日期跟在标题后面，颜色/字重用标题的，只是小一号 */
                .music-page .music-date { font-size: 0.85em; }
                .music-page .music-anchor-mark {
                    margin-left: 0.4em; font-size: 0.78em; color: var(--muted);
                    opacity: 0.35; transition: opacity 0.15s;
                }
                .music-page .music-card:hover .music-anchor-mark,
                .music-page .music-anchor:focus-visible .music-anchor-mark,
                /* 平时淡淡地露一个 # 提示可复制；hover 或原生跳过来（:target）时亮起来 */
                .music-page .music-card:target .music-anchor-mark { opacity: 1; }
                .music-page .music-divider {
                    overflow: hidden; white-space: nowrap; user-select: none;
                    color: var(--muted); opacity: 0.45; line-height: 1;
                }
                .music-page .music-head {
                    display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 10px;
                    margin-bottom: 0.6em;
                }
                .music-page .music-title { margin: 0; font-size: 1.05em; }
                .music-page .music-desc { margin: 0; font-size: 0.9em; opacity: 0.65; }
                .music-page .music-row {
                    display: flex; align-items: center; flex-wrap: wrap; gap: 8px 10px;
                }
                .music-page .music-progress { width: 200px; max-width: 100%; margin: 0; }
                .music-page .music-program {
                    max-width: 190px; font: inherit; font-size: 0.85em;
                    background: var(--bg-code); color: inherit;
                    border: 1px solid var(--border); border-radius: 4px; padding: 0.15em 0.3em;
                }
                .music-page .music-time {
                    font-variant-numeric: tabular-nums; font-size: 0.85em; opacity: 0.7;
                }
                .music-page .music-status { margin: 0.5em 0 0; color: #b55454; font-size: 0.9em; }
                /* 下载按钮跟 Play/Sheet 同款；录制时压暗一点 */
                .music-page .music-dl:disabled { opacity: 0.6; cursor: default; }
                .music-page .music-dl-status {
                    font-size: 0.82em; color: var(--muted); font-variant-numeric: tabular-nums;
                }
                .music-page .music-status:empty { display: none; }
                /* ABC 源码：点 sheet 按钮才显示 */
                .music-page .music-source { margin: 0.7em 0 0; }
                /* 五线谱：限宽放在 wrapper 上 —— abcjs 给 .music-score 加的 padding-bottom 是百分比，
                   百分比 padding 按「包含块宽度」算，直接给 .music-score 限宽的话它仍按外层宽度预留高度，
                   就会在谱子下面留一大块空白 */
                .music-page .music-score-wrap { max-width: min(624px, 100%); margin-bottom: 0.8em; }
                .music-page .music-edit-hint { font-size: 0.8em; opacity: 0.55; }
                .music-page .music-custom { margin-top: 2.5em; }
                .music-page .music-input {
                    width: 100%; box-sizing: border-box; min-height: 7.5em; resize: vertical;
                    font-family: "SF Mono", "Fira Code", "Fira Mono", monospace;
                    font-size: 0.9em; line-height: 1.5;
                    background: var(--bg-code); color: inherit;
                    border: 1px solid var(--border); border-radius: 4px; padding: 0.6em 0.8em;
                }
            </style>
            <div class="music-intro"></div>
            <div class="music-list"></div>
            <section class="music-custom">
                <h2>自己写一段</h2>
                <p>用 ABC notation 写，点按钮会重新渲染乐谱并播放。</p>
                <textarea class="music-input music-custom-input" spellcheck="false" value=${CUSTOM_DEFAULT_ABC}></textarea>
                <div class="music-row">
                    <button class="music-build" type="button">渲染并播放</button>
                </div>
                <div class="music-custom-slot"></div>
            </section>
        </div>`;

    container.querySelector('.music-intro').append(renderMD(INTRO));

    const list = container.querySelector('.music-list');
    MUSICS.forEach((item, i) => {
        list.append(musicDivider());
        list.append(createMusicPlayer({ ...item, anchorId: musicAnchorId(item, i), href }).node);
    });

    // 自定义：重新建一张卡片、就地渲染乐谱（此时节点已挂进文档，能直接量宽度）并播放
    container.querySelector('.music-build').addEventListener('click', () => {
        const input = container.querySelector('.music-custom-input');
        const abc = input.value.trim();
        if (!abc) return;
        const player = createMusicPlayer({ name: '自定义', abc, anchorId: 'music-custom', href });
        container.querySelector('.music-custom-slot').replaceChildren(player.node);
        renderScore(player.node.querySelector('.music-score'));
        player.play();
    });

    return container;
}
