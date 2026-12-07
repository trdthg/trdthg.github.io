// TOY：8-keta 小册子编辑器（一张 A4 横版纸 → 8 面折页 zine）。
// 编辑器本身是一个独立应用页（自带 CSS/JS、app 式全屏布局、指针事件），不进 SPA 路由，
// 所以这里只放介绍 + 新窗口打开的入口，不嵌 iframe。
// 日志只属于这个 app：编辑器顶栏的「日志」按钮 → 可滚动弹窗，数据读 editor 同目录的 log.json。
// 文件尾把本页注册进 TOYS 列表（见 pages/toy.js）。

const ZINE_EDITOR_URL = '/pages/toys/zine/editor.html';

function renderToyZine() {
    const container = html`
        <div class="toy-page zine-page">
            <style>
                /* TOY 页局部样式：所有选择器都限定在 .toy-page 下 */
                .zine-page .zine-lead { margin: 0.6em 0 1.1em; line-height: 1.7em; }
                .zine-page .zine-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; margin: 1.1em 0 1.6em; }
                .zine-page .zine-open {
                    display: inline-block; padding: 8px 16px; border: 1px solid var(--link);
                    color: var(--link); text-decoration: none;
                }
                .zine-page .zine-open:hover { background: var(--link); color: #fff; }
                .zine-page .zine-note { color: var(--muted); font-size: 0.92em; }
                .zine-page .zine-cap { color: var(--muted); font-size: 0.9em; margin-bottom: 1.6em; }
                .zine-page ul, .zine-page ol { line-height: 1.8em; }
                .zine-page .zine-tips { margin-top: 1.6em; line-height: 1.8em; }
            </style>

            <h1>8 页 A4 小册子编辑器</h1>

            <div class="zine-actions">
                <a class="zine-open" href=${ZINE_EDITOR_URL} target="_blank" rel="noopener">打开编辑器 ↗</a>
            </div>

            <p class="zine-tips">
                参考这篇帖子 https://news.ycombinator.com/item?id=50559719
                <br />
                反正感觉不管怎么样，折叠后都是对不齐的，打印后都是有边距的，所以裁纸刀基本是必备的，幸好打印店一般都有
                <br />
                功能参考了 <a href="https://fanzines.app/en/editor" target="_blank" rel="noopener">fanzines.app</a>，但我想做两页的图。
            </p>
        </div>
    `;
    return container;
}
