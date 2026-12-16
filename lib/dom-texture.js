// lib/dom-texture.js
// -----------------------------------------------------------------------------
// 把任意 DOM 元素变成 WebGL 纹理，并跑一遍片元着色器。
//
// 底层就是 Chrome 158 起默认开启的 Canvas Place Element（HTML in Canvas）：
//   <canvas content="drawable"><div drawable>…</div></canvas>
//   gl.texElementSubImage2D(...)        // DOM 快照 → 纹理
//   canvas.updateElementGeometry(...)   // 让命中测试 / 无障碍跟着画出来的位置走
//
// 这个 lib 只做两件事：把元素搬进 canvas、把 canvas 摆在元素原来的位置，
// 再按同样大小把纹理画满，因此元素依然可以点击、聚焦、输入、选中。
//
// 用法（JS 全局变量 DomTexture，无模块化）：
//   const fx = DomTexture.apply(document.querySelector('#card'), {
//       effect: 'crt',           // crt | glass | chroma | ghost | plain，或自定义参数
//       wave: 0.4, split: 0.3, scan: 0.4, vignette: 0.6,   // 水波 / RGB 分离 / 扫描线 / 暗角
//       lens: 1,                 // 鼠标透镜强度，0 = 关（不跟指针动）
//       edge: 0.4,               // 绿色描边强度，0 = 关
//       speed: 1,                // 动画速度
//       animate: true,           // false = 不跑 rAF，只在快照变化 / 指针移动时重画（header 那种常驻元素用）
//   });
//   DomTexture.ghost(el);        // 等价于 effect:'ghost'（透明背景纯文字，只要虚影）
//   DomTexture.apply(el, 'ghost')// 预设名也可以直接当第二个参数
//   fx.set({ wave: 0 });         // 运行时调参
//   fx.canvas;                   // 画布本体
//   fx.dispose();                // 还原成普通 DOM
//
// 自定义着色器：options.fragment 传一段 GLSL，lib 会拼上 prelude，
// 你只负责写 `void main()`，可用的东西见下方 PRELUDE。
//
// 注意：
//  - 元素会被移进 canvas，因此 position/float 之类不再生效（lib 会临时改成 static）
//  - 尺寸在挂载时固定，需要改尺寸调用 fx.resize(w, h)
//  - 元素背景透明时会露出 uBackground（默认近黑）
// -----------------------------------------------------------------------------
(function (global) {
    'use strict';

    // 需要 Chrome 158+：content 属性 + WebGL 的 texElementSubImage2D
    const SUPPORTED = (() => {
        try {
            const gl = document.createElement('canvas').getContext('webgl2');
            return !!gl
                && 'content' in document.createElement('canvas')
                && 'texElementSubImage2D' in Object.getPrototypeOf(gl);
        } catch (e) {
            return false;
        }
    })();

    const VS = `#version 300 es
in vec2 p;
out vec2 vUv;
void main() {
    // DOM 快照进纹理时 v=0 在顶部，这里翻过来
    vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
    gl_Position = vec4(p, 0, 1);
}`;

    // 自定义 fragment 可以用的变量：
    //   in vec2 vUv            0..1，左上角是 (0,0)
    //   uniform sampler2D uTex DOM 快照
    //   uniform vec2 uTexel    1 / 纹理尺寸
    //   uniform vec2 uSize     canvas 像素尺寸
    //   uniform float uTime    秒
    //   uniform vec2 uMouse    0..1，左上角是 (0,0)
    //   uniform vec3 uBackground 透明区域露出的底色
    const PRELUDE = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uSize;
uniform float uScale;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uBackground;
vec4 domSample(vec2 uv) { return texture(uTex, uv); }
float lensAt(vec2 uv) { vec2 d = uv - uMouse; return exp(-dot(d, d) * 22.0); }
`;

    const FRAGMENT = `
uniform float uWave;
uniform float uSplit;
uniform float uScan;
uniform float uVignette;
uniform float uLens;
uniform float uEdge;

void main() {
    vec2 uv = vUv;
    float lens = lensAt(uv);

    // 鼠标透镜：附近放大一点，边缘自然衰减（放大太多字会糊，0.035 足够感觉到）
    uv -= (uv - uMouse) * 0.035 * uLens * lens;

    // 水波
    uv.x += sin(uv.y * 14.0 + uTime * 1.3) * 0.004 * uWave;
    uv.y += sin(uv.x * 11.0 + uTime * 1.0) * 0.0035 * uWave;

    // RGB 分离：越靠近透镜越明显。位移按 CSS 像素算 —— 用 uv 比例的话，
    // 同样的 split 在 40px 宽的导航项上肉眼看不见，在 850px 宽的整条 header 上又糊成一片
    float cssW = uSize.x / max(uScale, 1.0);
    float s = uSplit * (1.0 + 2.2 * lens) / max(cssW, 1.0);
    vec4 mid = domSample(uv);
    vec4 red = domSample(uv + vec2(s, 0.0));
    vec4 blue = domSample(uv - vec2(s, 0.0));

    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);

    // 每个通道带着自己的 alpha 和底色混合 —— 只有这样才能让「透明背景的元素」
    //（比如纯文字链接）分离出红/蓝两个虚影，而不是把中间像素的 alpha 一拉到底
    vec3 col;
    col.r = mix(uBackground.r, red.r, red.a);
    col.g = mix(uBackground.g, mid.g, mid.a);
    col.b = mix(uBackground.b, blue.b, blue.a);
    col = mix(uBackground, col, inside);

    // 扫描线
    float line = 0.5 + 0.5 * sin(vUv.y * (uSize.y / max(uScale, 1.0)) * 1.4 + uTime * 1.6);
    col *= 1.0 - uScan * 0.30 * line;

    // 绿色描边。三个细节：
    //   1) 用 mix 而不是叠加 —— 浅色卡片上叠加会直接烧成白色
    //   2) 厚度按「像素」算而不是 uv：矩形卡片宽高差很多时，uv 单位画出来的
    //      横边只有纵边的几十分之一，看起来像只有左右有框
    //   3) 往里缩半个多像素：画布和快照的尺寸差不到 1px，最外圈可能是半透明像素
    vec2 pxy = uv * uSize;
    vec2 edgePx = min(pxy, uSize - pxy);          // 到四条边的距离（设备像素）
    float ed = min(edgePx.x, edgePx.y);
    float ring = smoothstep(0.4 * uScale, 0.7 * uScale, ed) *
                 (1.0 - smoothstep(1.8 * uScale, 2.6 * uScale, ed));
    // mid.a 让透明的地方（比如卡片圆角外面）不上色，圆角才不会被画成方框
    col = mix(col, vec3(0.10, 0.95, 0.55), ring * uEdge * mid.a * inside);

    // 暗角
    float d2 = dot(uv - 0.5, uv - 0.5);
    col *= 1.0 - uVignette * 0.55 * d2;

    outColor = vec4(col, 1.0);
}`;

    // effect 只决定一组系数，具体想微调就直接传同名参数覆盖
    const PRESETS = {
        crt: { wave: 0.25, split: 0.20, scan: 0.35, lens: 0.8, vignette: 0.60, edge: 0.40, speed: 1.0 },
        glass: { wave: 0.75, split: 0.05, scan: 0.00, lens: 1.5, vignette: 0.80, edge: 0.10, speed: 1.1 },
        chroma: { wave: 0.12, split: 1.60, scan: 0.12, lens: 0.6, vignette: 0.55, edge: 0.30, speed: 0.8 },
        plain: { wave: 0.00, split: 0.00, scan: 0.00, lens: 0.0, vignette: 0.00, edge: 0.00, speed: 1.0 },
        // 透明背景的元素（纯文字）专用：只留红蓝虚影，扫描线/暗角/描边全关，底色取页面纸色
        ghost: {
            wave: 0.04, split: 0.90, lens: 0, scan: 0, vignette: 0, edge: 0, speed: 0.6,
            background: [0.961, 0.941, 0.910],
        },
    };

    const UNIFORM_KEYS = ['wave', 'split', 'scan', 'lens', 'vignette', 'edge', 'speed'];

    function resolveOptions(options) {
        const opts = Object.assign({ effect: 'crt' }, options);
        const preset = PRESETS[opts.effect] || PRESETS.crt;
        for (const k of UNIFORM_KEYS) {
            if (opts[k] === undefined || opts[k] === null) opts[k] = preset[k];
        }
        if (opts.background === undefined) {
            opts.background = preset.background || [0.028, 0.033, 0.055];
        }
        if (opts.maxDpr === undefined) opts.maxDpr = 2.5;
        if (opts.animate === undefined) opts.animate = true;
        return opts;
    }

    function compile(gl, type, src) {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            const log = gl.getShaderInfoLog(sh);
            gl.deleteShader(sh);
            throw new Error('DomTexture: shader 编译失败\n' + log);
        }
        return sh;
    }

    /**
     * @param {Element|string} target
     * @param {object} [options]
     * @returns {{supported:boolean, canvas:HTMLCanvasElement|null, gl:WebGL2RenderingContext|null,
     *            element:Element, set:Function, resize:Function, requestRepaint:Function, dispose:Function}}
     */
    function apply(target, options) {
        const el = typeof target === 'string' ? document.querySelector(target) : target;
        if (!el) throw new Error('DomTexture.apply: 找不到元素');

        // 第二个参数也可以直接写预设名：DomTexture.apply(el, 'ghost')
        if (typeof options === 'string') options = { effect: options };
        const opts = resolveOptions(options);

        if (!SUPPORTED) {
            const warn = (opts.onUnsupported || console.warn);
            warn('DomTexture: 当前浏览器不支持 Canvas Place Element（需要 Chrome 158+），已跳过。');
            return {
                supported: false, canvas: null, gl: null, element: el,
                set() { }, resize() { }, requestRepaint() { }, dispose() { },
            };
        }

        // ---- 1. 记录元素原本的盒子和位置 ----
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const savedCssText = el.style.cssText;
        const hadDrawable = el.hasAttribute('drawable');

        // ---- 2. 造 canvas，并让它的盒子落在元素原来的位置 ----
        const canvas = document.createElement('canvas');
        canvas.setAttribute('content', 'drawable');
        canvas.style.width = rect.width + 'px';
        canvas.style.height = rect.height + 'px';
        canvas.style.margin = cs.margin;
        canvas.style.float = cs.float;
        canvas.style.verticalAlign = cs.verticalAlign;
        canvas.style.display = /inline/.test(cs.display) ? 'inline-block' : 'block';
        if (cs.position !== 'static') {
            canvas.style.position = cs.position;
            canvas.style.top = cs.top;
            canvas.style.right = cs.right;
            canvas.style.bottom = cs.bottom;
            canvas.style.left = cs.left;
            canvas.style.zIndex = cs.zIndex;
        }

        // ---- 3. 元素搬进 canvas：静态定位 + 盒尺寸锁死，保证它铺满画布、纹理 1:1 ----
        el.style.cssText = savedCssText;
        el.style.position = 'static';
        el.style.inset = 'auto';
        el.style.margin = '0';
        el.style.float = 'none';
        el.style.transform = 'none';
        el.style.display = 'block';
        el.style.boxSizing = 'border-box';
        el.style.width = rect.width + 'px';
        el.style.height = rect.height + 'px';
        el.style.minWidth = '0';
        el.style.minHeight = '0';
        el.style.maxWidth = 'none';
        el.style.maxHeight = 'none';
        el.setAttribute('drawable', '');

        el.parentNode.insertBefore(canvas, el);
        canvas.appendChild(el);

        // ---- 4. WebGL ----
        let gl = null, program = null, buffer = null, texture = null, vao = null;
        let texSize = { w: 0, h: 0 };
        let raf = 0, destroyed = false, firstDraw = false;
        // 默认把「透镜中心」放在画布外：没碰鼠标时不该有任何放大/分离漂移，
        // 不然元素一挂上，中间那块就直接糊了
        const mouse = [8, -8];
        let startedAt = performance.now();
        let geometrySent = false;
        const uni = {};

        function teardownDOM() {
            canvas.replaceWith(el);
            el.style.cssText = savedCssText;
            if (!hadDrawable) el.removeAttribute('drawable');
        }

        function fail(err) {
            teardownDOM();
            canvas.remove();
            if (opts.onError) opts.onError(err);
            else console.error(err);
            throw err;
        }

        try {
            gl = canvas.getContext('webgl2', {
                antialias: false,
                alpha: false,
                premultipliedAlpha: false,
                powerPreference: 'high-performance',
            });
            if (!gl) throw new Error('DomTexture: WebGL2 不可用');

            const fs = PRELUDE + (opts.fragment || FRAGMENT);
            program = gl.createProgram();
            gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VS));
            gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fs));
            gl.linkProgram(program);
            if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
                throw new Error('DomTexture: program 链接失败\n' + gl.getProgramInfoLog(program));
            }
            gl.useProgram(program);

            vao = gl.createVertexArray();
            gl.bindVertexArray(vao);
            buffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const posLoc = gl.getAttribLocation(program, 'p');
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
            for (const name of ['uTex', 'uTexel', 'uSize', 'uTime', 'uMouse', 'uBackground',
                                'uWave', 'uSplit', 'uScan', 'uVignette', 'uLens', 'uEdge', 'uScale']) {
                uni[name] = gl.getUniformLocation(program, name);
            }
            gl.uniform1i(uni.uTex, 0);
        } catch (e) {
            if (program && gl) gl.deleteProgram(program);
            fail(e);
        }

        // ---- 5. 尺寸 / 像素比 ----
        // 注意：canvas 的 device-pixel-content-box 报的是它自己 bitmap 的尺寸（会自我循环），
        // 所以这里老老实实按 CSS 尺寸 × devicePixelRatio 算，再用 maxDpr 封顶。
        function syncBitmap() {
            const dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr);
            const w = Math.max(1, Math.ceil(canvas.clientWidth * dpr));
            const h = Math.max(1, Math.ceil(canvas.clientHeight * dpr));
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
        }

        syncBitmap();   // 先有一个合法的 drawing buffer

        // 换屏幕 / 系统缩放比例变了，ResizeObserver 不一定知道
        let dprWatcher = null;
        function watchDpr() {
            if (dprWatcher) dprWatcher.removeEventListener('change', onDprChange);
            dprWatcher = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
            dprWatcher.addEventListener('change', onDprChange);
        }
        function onDprChange() {
            syncBitmap();
            geometrySent = false;
            canvas.requestPaint();
            watchDpr();
        }
        watchDpr();

        // ---- 6. DOM 快照 → 纹理 ----
        function upload() {
            let size;
            try {
                size = canvas.getElementImageDefaultSize(el);
            } catch (e) {
                return;   // 还没有快照（首帧前的 paint 不会来，这里只是兜底）
            }
            const w = Math.max(1, Math.ceil(size.width));
            const h = Math.max(1, Math.ceil(size.height));

            if (!texture || w !== texSize.w || h !== texSize.h) {
                if (texture) gl.deleteTexture(texture);
                texture = gl.createTexture();
                gl.bindTexture(gl.TEXTURE_2D, texture);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
                texSize = { w, h };
            }
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, el);   // 快照 → 纹理
            if (uni.uTexel) gl.uniform2f(uni.uTexel, 1 / texSize.w, 1 / texSize.h);
            firstDraw = true;
        }

        function geometry() {
            // 元素在 canvas 里就是 (0,0)、大小一致，所以是恒等变换；
            // 这一步主要是让命中测试 / a11y 知道元素画在哪
            canvas.updateElementGeometry(el, {
                preserveHitTestOrder: true,
                canvasTransform: new DOMMatrix(),
            });
        }

        function draw() {
            if (destroyed) return;
            if (opts.animate) raf = requestAnimationFrame(draw);
            if (!firstDraw) return;

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.useProgram(program);
            gl.bindVertexArray(vao);

            const t = (performance.now() - startedAt) / 1000 * opts.speed;
            if (uni.uTime) gl.uniform1f(uni.uTime, t);
            if (uni.uMouse) gl.uniform2f(uni.uMouse, mouse[0], mouse[1]);
            if (uni.uSize) gl.uniform2f(uni.uSize, canvas.width, canvas.height);
            if (uni.uScale) gl.uniform1f(uni.uScale, canvas.width / Math.max(canvas.clientWidth, 1));
            if (uni.uBackground) gl.uniform3fv(uni.uBackground, opts.background);
            if (uni.uWave) gl.uniform1f(uni.uWave, opts.wave);
            if (uni.uSplit) gl.uniform1f(uni.uSplit, opts.split);
            if (uni.uScan) gl.uniform1f(uni.uScan, opts.scan);
            if (uni.uVignette) gl.uniform1f(uni.uVignette, opts.vignette);
            if (uni.uLens) gl.uniform1f(uni.uLens, opts.lens);
            if (uni.uEdge) gl.uniform1f(uni.uEdge, opts.edge);

            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        // ---- 7. 事件 ----
        function onPaint() {
            if (destroyed) return;
            upload();
            if (!geometrySent && firstDraw) {
                geometry();
                geometrySent = true;
            }
            if (!opts.animate) draw();   // 不跑 rAF：paint / 指针移动时才重画
        }

        function onPointerMove(e) {
            const r = canvas.getBoundingClientRect();
            if (!r.width || !r.height) return;
            mouse[0] = (e.clientX - r.left) / r.width;
            mouse[1] = (e.clientY - r.top) / r.height;
            if (!opts.animate) draw();
        }

        canvas.addEventListener('paint', onPaint);
        if (opts.pointer !== false) canvas.addEventListener('pointermove', onPointerMove);

        // 触摸会滚动页面，不搞 hover 了；指针离开后回到中心，效果不至于停在角落
        canvas.addEventListener('pointerleave', () => {
            mouse[0] = 8;      // 透镜中心挪回画布外
            mouse[1] = -8;
            if (!opts.animate) draw();   // 不跑 rAF 的元素要手动重画一次，否则透镜会停在原地
        });

        const ro = new ResizeObserver(() => {
            syncBitmap();
            geometrySent = false;
            canvas.requestPaint();   // 网格比例变了 → 需要重新生成快照
            if (!opts.animate) draw();
        });
        ro.observe(canvas);

        canvas.requestPaint();
        if (opts.animate) raf = requestAnimationFrame(draw);

        // ---- 8. 清理 ----
        function destroy() {
            if (destroyed) return;
            destroyed = true;
            cancelAnimationFrame(raf);
            ro.disconnect();
            if (dprWatcher) dprWatcher.removeEventListener('change', onDprChange);
            canvas.removeEventListener('paint', onPaint);
            canvas.removeEventListener('pointermove', onPointerMove);
            canvas.removeEventListener('webglcontextlost', onContextLost);
            if (texture) gl.deleteTexture(texture);
            if (buffer) gl.deleteBuffer(buffer);
            if (vao) gl.deleteVertexArray(vao);
            if (program) gl.deleteProgram(program);
            teardownDOM();
            canvas.remove();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        }

        // GPU 掉线 / 上下文丢失时别把元素留在 canvas 里变成空白，
        // 直接还原成普通 DOM（header 这种常驻元素尤其需要）
        function onContextLost(e) {
            e.preventDefault();
            destroy();
        }
        canvas.addEventListener('webglcontextlost', onContextLost);

        // ---- 9. 对外 API ----
        return {
            supported: true,
            element: el,
            canvas: canvas,
            gl: gl,
            get textureSize() { return texSize; },

            set(next) {
                if (next && next.effect) Object.assign(opts, PRESETS[next.effect] || {});
                for (const k of UNIFORM_KEYS) {
                    if (next && next[k] !== undefined) opts[k] = next[k];
                }
                if (next && next.background) opts.background = next.background;
                canvas.requestPaint();
            },

            resize(w, h) {
                canvas.style.width = w + 'px';
                canvas.style.height = h + 'px';
                el.style.width = w + 'px';
                el.style.height = h + 'px';
                syncBitmap();
                canvas.requestPaint();
            },

            requestRepaint() { canvas.requestPaint(); },

            dispose() { destroy(); },
        };
    }

    global.DomTexture = {
        apply: apply,
        supported: SUPPORTED,
        effects: Object.keys(PRESETS),
        presets: PRESETS,
        // 透明背景的纯文字用这个就够：DomTexture.ghost(el)
        ghost: (target, options) => apply(target, Object.assign({ effect: 'ghost' }, options)),
    };
})(globalThis);
