# Website

个人站点。没有构建步骤，纯静态：`index.html` 是唯一的壳，其余都是直接加载的普通脚本。

## 结构

```
index.html          唯一的 HTML 壳（也是 404.html 的来源）
router.js           路由：URL query → 页面组件，并负责站内导航
style.css
lib/                通用工具（htm 的 h 函数、Markdown 渲染、代码块复制…）
pages/              页面组件，一个页面一个文件，导出 renderXxx() / afterXxx()
pages/toys/         小玩具，一个文件一个 toy（也可以是一个独立应用目录，见「TOY」一节）
pages/games/        Odin 游戏工程（构建产物 build/ 不入库，见下）
trans/              旧博客的 Markdown 原文（长文按需 fetch）
scripts/            零散脚本（相册图片转 webp 等）
```

## 路由

| URL | 页面 |
| --- | --- |
| `/` | 文章列表 |
| `/?post=<标题>` | 某篇文章（标题就是 `entryTitle()` 的结果，URL 里 encodeURIComponent） |
| `/?page=toy`、`/?page=toy&toy=<id>` | 玩具列表 / 单个玩具 |
| `/?page=game`、`/?page=game&game=<id>` | 游戏列表 / 打开某个游戏的模态 |
| `/?page=music`、`/?page=photo`、`/?page=about` | 对应页面 |

三条约束：

1. **导航是客户端路由**：站内 `<a>` 的点击被 `router.js` 拦下来走 `pushState`，只重渲染 `#content`，
   不重新加载文档（脚本 / GA / giscus 一个会话只初始化一次）。所以新增链接直接写 `href="?page=xxx"` 就行，
   不需要 onclick，后退/前进由 `popstate` 处理。
2. **URL 用 query 风格，不用 path 风格**（不要写成 `/music`）：path 风格在静态托管上没有对应文件，
   刷新/直接访问会 404 —— GitHub Pages 只能靠 `404.html` 把内容换成 SPA，状态码仍是 404，
   console 里会报一条 `Failed to load resource`。query 风格永远只请求 `/` 这个真实文件，刷新天然 200，
   本地任何静态服务器都能用。URL 格式由 `router.js` 的 `parseRoute()` / `routeHref()` 定义，页面里按同样的
   格式手写链接（`?page=<名字>[&<子参数>=<值>]`，文章是 `?post=<标题>`）。
3. **`index.html` 里有 `<base href="/">`**：所有相对 URL（脚本、图片、fetch 的 `.md`）都以站点根为基准。
   query 风格下路径永远是 `/`，本来是多余的，但 `404.html` 兜底页（拼错的路径）需要它，
   所以保留。

新增一篇文章：在 `pages/posts.js`（或 `pages/old-posts.js`）的数组里加一条记录即可，
`{ date, note }` 便签、`{ date, post }` 内联短文、`{ date, title, file }` 长文（按需加载 .md）。

支持的 Markdown：标题、段落、列表（含嵌套和 `- [ ]` 任务列表）、分隔线、代码块、行内代码、
粗体 `**x**`、斜体 `_x_`、删除线 `~~x~~`（**标题里也可以只写单个 `~x~`**，正文里单个 `~` 留给「~5 块」这种约数）、
链接、图片（规则见下）。

图片写作 `![说明](url)`：**独占一行时 alt 会变成图片下方居中显示的图注**（字号/颜色和正文一样）（`<figure class="md-figure">`），
图片和文字混在同一行则还是行内图、不出图注；写空的 alt `![](url)` 就不出图注（装饰图用这个）。

**隔空行 = 换行（竖着排），不隔空行 = 同一行（横着排、可左右滑）**：

```
![竖排 A](a.webp)

![竖排 B](b.webp)

![横排 1](1.webp)
![横排 2](2.webp)
![横排 3](3.webp)
```

分组只认空行：一行写一张、一行写三张（`![甲](1.webp) ![乙](2.webp)`）都算同一行；想要竖着排，
就在每张图之间隔一个空行。多张图片时外面套一层 `.strip`（相册页同款：宽度上限 480px、
高度上限 360px、横向滑动、触屏无滚动条、鼠标端细滚动条），每张图仍带自己的 alt 图注。

新增一个页面：`pages/<名字>.js` 里写 `render<名字>()`（返回 `html\`\`` 节点）+ 可选的 `after<名字>(content, route)`，
在 `index.html` 加 `<script>`，然后在 `router.js` 的 `PAGES` 里加一行
（导航文字、详情页子参数名、render / title / after 都在这张表里）。

## TOY

toy 有两种挂法：

1. **普通 toy**：`pages/toys/<id>.js` 导出 `renderToyXxx()`，用 `html\`\`` 产出 DOM（局部样式
   都写在 `.toy-page` 下面），然后在 `pages/toy.js` 的 `TOYS` 里加一行 `{ id, title, desc, render }`，
   并在 `index.html` / `404.html` 里加 `<script>`。
2. **自带一套 UI 的独立应用**（不跟 SPA 共用 CSS、app 式全屏布局、要自己的指针/键盘事件，
   比如图片编辑器）：做成 `pages/toys/<id>/` 下的普通静态页（自己带 CSS/JS，不进 SPA 路由），
   toy 的 render 只写介绍 + 一个 `target="_blank"` 的入口链接，**不嵌 iframe**（省得两套滚动/
   快捷键/焦点互相打架）。参考 `pages/toys/zine.js` + `pages/toys/zine/editor.html`
   （8-keta 小册子编辑器，同目录还有个它自己的 `log.json`，只被这个 app 读）。

## 游戏（Odin + raylib → WebAssembly）

源码在 `pages/games/<id>/`，构建产物 `pages/games/<id>/build/` 不入库：

- 桌面版 `make -C pages/games/jump desktop`（`build/desktop/jump`）
- Web 版 `make -C pages/games/jump web`（`build/web/`，本地预览 `make -C pages/games/jump serve`）

CI 每次部署时现编 web 版。注意 `publish_dir` 是仓库根目录、发布走 `git add --all`，所以：

- `.gitignore` 里的 `/**/build/` 会被 workflow 在发布前 `sed` 删掉，否则刚编出来的 wasm 发不出去；
- 反过来，任何**在 CI 工作区里产生的垃圾都要写进 `.gitignore`**（例如 `emsdk-cache/`），
  否则会被一起推到 gh-pages（超 100MB 的文件会被 GitHub 直接拒收）。

## 相册

原图/原视频（含 EXIF/GPS）放 `assets/images/photos/raw/`（已 gitignore），跑 `python scripts/convert_webp.py`
生成 720p 照片（webp）和 360p 视频（AV1/WebM + poster），都已脱敏；再把文件名填进 `pages/photo.js`
（照片写 `url`，视频写 `video: [...]`，渲染成循环自动播的 `<video>`）。
