// ABOUT 页面组件。
//
// 「联系方式」那两行链接是挂进 <canvas content="drawable"> 的真 DOM
//（lib/dom-texture.js，底层是 Chrome 158 起的 Canvas Place Element）：
// 整块当成 WebGL 纹理，用 ghost 预设（只留红蓝分离的虚影）。
// 没有卡片底色，所以透明区域直接透出页面底色。两行是纯文本不是链接，
// 拖选复制照常（命中测试也跟着画出来的位置走）。
//
// 不支持的环境里 apply() 什么都不做（DOM 原样留着），就是两行普通文字。
//
// mountAbout 把 canvas 效果注册进 page scope，换页时由 router 统一回收。

async function renderAbout() {
    // 正文：内联 Markdown，想混 HTML 就再拆一段出来自己拼
    const md = `
# ABOUT
你好...

不知道要写点什么

总之下面是一些我想做的项目

- khinsider 客户端，支持安卓 tv 和 steamdeck 游戏模式，手柄支持
    - 做完了 [https://github.com/trdthg/khinsiderTV](https://github.com/trdthg/khinsiderTV)
    - 感觉要加一下互联网档案馆作为数据源，里面好东西真多
- 开源的舞力全开，可能类似 osu! 的运作方式，所有人都需要一颗舞动的灵魂
- 更多游戏... 还没想好

我以前使用网易云音乐和 foobar2000 自行下载专辑听音乐，但现在直接使用 bilibili/youtube 收藏夹

[https://space.bilibili.com/110777624/favlist](https://space.bilibili.com/110777624/favlist)

你可以在这里了解我喜欢的音乐类型

感谢您的随意浏览，祝您上午好，中午好，下午好，晚安

## 联系方式
`;

    // 联系方式本身也走 markdown（排版、字体、颜色全都复用正文那一套），
    // 只是多包一层 div，好把整块挂成 canvas 纹理
    // 写成 markdown 列表，但样式里把 ul 的缩进/圆点去掉、用 ::before 换成字面的 "- "
    // （正文是等宽字体，"- " 比默认圆点更像原稿）
    const contactMd = `- t-r-d-t-h-g-4-7@gmail.com (删除所有的 '-')
- https://t.me/trdthg_group
`;
    // 只有这一处在用，样式直接内联：字体/颜色/行距全继承正文 markdown，
    // 只补两件事 —— 收窄到 520px（虚影按 uv 比例分离，框越宽位移越大）、
    // 留一点 padding（贴边的虚影/透镜采样会被切掉，透明看不出）
    const contact = html`
        <style>
            #about-contact {
                max-width: 520px;
                padding: 0.15em 0.6em 0.35em;
            }
            /* 列表默认的圆点和 40px 缩进换成字面的 "- "，顺带把 ul 的外边距清零 */
            #about-contact ul {
                margin: 0;
                padding: 0;
                list-style: none;
            }
            #about-contact li::before {
                content: '- ';
            }
        </style>
        <div id="about-contact">${renderMD(contactMd)}</div>`;

    return html`<div>${renderMD(md)}${contact}</div>`;
}

function mountAbout({ content, scope }) {
    if (typeof DomTexture === 'undefined') return;
    const el = content.querySelector('#about-contact');
    if (!el) return;

    // 透明背景的纯文字 → 直接用 lib 的 ghost 预设（红蓝虚影，扫描线/暗角/描边全关）
    scope.effect(() => {
        const fx = DomTexture.ghost(el);
        return () => fx.dispose();
    });
}
