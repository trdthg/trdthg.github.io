// 极简「条件渲染」路由 —— 就是一张页面表。
//   1. 从 location.search 解析出路由（query 风格 URL，见 parseRoute）
//   2. 查 PAGES 表，调对应页面组件的 render(route)，拿到 DOM 节点（html`` / DocumentFragment）
//   3. 统一挂载到 #content（replaceChildren）；document.title 不随页面变，固定写在 index.html 里
//   4. 页面生命周期钩子：mount → rendered →（换页前）unmount，详见 PAGES 上面的说明
//
// 导航是客户端路由：拦截站内 <a> 的点击 → pushState + 只重渲染 #content，不重新加载文档。
// 所以脚本 / GA / giscus 一个会话里只初始化一次，切页面没有白屏；后退前进走 popstate。
//
// URL 用 query 风格，格式统一：?page=<名字>[&<子参数>=<值>]
//   ?page=posts、?page=posts&post=雪、?page=game&game=jump、?page=toy&toy=ascii-art
// 站点根（无参数）也是首页，所以 / 和 ?page=posts 等价。
// 不用 /music 这种 path 风格：静态托管上没有对应文件，刷新/直接访问会 404
// （GitHub Pages 只能靠 404.html 把内容换成 SPA，状态码仍是 404，console 里会报一条
//  Failed to load resource）。query 风格永远只请求 `/` 这个真实文件，刷新天然 200。
// 页面里的链接按这个格式手写，不认识的 query 一律当首页。
//
// 新增一个页面：pages/<名字>.js 写 render/mount → index.html 加 <script> → 下面 PAGES 加一行。
//
// 用法：index.html 里放 <div class="home-link"></div> 和 <main id="content"></main>，
//       在 body 末尾按顺序引入数据脚本和本文件即可。
(function () {

    // 页面表：一个页面一行 —— 导航文字、详情页的子参数名、render(route) 和生命周期钩子
    //   mount({content, route, scope})     DOM 已插入：挂 canvas / 渲染依赖尺寸的东西，返回到 scope 里
    //   rendered({content, route, scope})  渲染完成后的第一帧（滚锚点就发生在这之后）
    //   resize / unmount                   可选；资源回收优先用 scope.effect 返回的 disposer
    const PAGES = {
        posts: { label: 'POST', param: 'post', render: renderPosts, mount: mountPosts },
        toy: { label: 'TOY', param: 'toy', render: renderToyList },
        game: { label: 'GAME', param: 'game', render: renderGameList, mount: mountGame },
        music: { label: 'MUSIC', render: renderMusic, mount: mountMusic },
        photo: { label: 'PHOTO', render: renderPhoto },
        about: { label: 'ABOUT', render: renderAbout, mount: mountAbout },
    };

    // —— URL ↔ 路由（纯函数，只依赖 PAGES）——

    // search → route；不是本站认的 URL 就返回 null（交给调用方/浏览器处理）
    //   （空）                  → { page: 'posts' }   站点根就是首页
    //   ?page=posts            → { page: 'posts' }
    //   ?page=posts&post=雪     → { page: 'posts', post: '雪' }
    //   ?page=game&game=jump   → { page: 'game', game: 'jump' }
    function parseRoute(search) {
        const p = new URLSearchParams(search);
        if (!p.toString()) return { page: 'posts' };

        const page = p.get('page');
        const def = PAGES[page];
        if (!def) return null;

        const route = { page };
        const sub = def.param ? p.get(def.param) : '';   // 子参数缺省 = 列表页
        if (sub) route[def.param] = sub;
        return route;
    }

    // route → 站内 URL，格式统一：?page=<名字>[&<子参数>=<值>]
    function routeHref(route) {
        const def = PAGES[route.page] || PAGES.posts;
        const p = new URLSearchParams({ page: route.page });
        if (def.param && route[def.param]) p.set(def.param, route[def.param]);
        return '/?' + p;
    }

    // 站内 URL（location 或 <a href>）→ route；不是站内路由返回 null，交给浏览器当普通链接处理
    function routeOf(url) {
        if (url.origin !== location.origin) return null;
        if (url.pathname !== '/' && url.pathname !== '/index.html') return null;
        return parseRoute(url.search);
    }

    // —— 导航条 ——

    function renderNav(nav, route) {
        // 导航栏直接由 PAGES 生成（顺序就是表里的顺序），当前页加 .active
        nav.replaceChildren(html`
            ${Object.keys(PAGES).map((id, i) => [
                i ? ' | ' : '',
                html`<a id=${id} href=${routeHref({ page: id })} class=${id === route.page ? 'active' : null}>${PAGES[id].label}</a>`,
            ])}
            ${' | ᗜ˰ᗜ'}
        `);
    }

    // —— 生命周期原语 ——
    // 谁占资源谁在 mount 里 scope.effect(...) 注册 disposer，由 scope 统一回收；
    // 单个效果抛错只记日志，不影响别的效果和路由状态。
    //   layout：文档级（导航 / 页头这种跨页面常驻的东西），活一次；
    //           resize / 字体变化时 refresh（全拆再全挂）
    //   page ：每次换页新建，换页前 destroy
    function createScope() {
        const factories = [];
        let disposers = [];

        const run = fn => {
            try {
                const dispose = fn();
                if (typeof dispose === 'function') disposers.push(dispose);
            } catch (err) {
                console.error(err);
            }
        };
        const sweep = () => {
            for (const dispose of disposers) {
                try { dispose(); } catch (err) { console.error(err); }
            }
            disposers = [];
        };

        return {
            effect(fn) { factories.push(fn); run(fn); },
            refresh() { sweep(); for (const fn of factories) run(fn); },
            destroy() { sweep(); factories.length = 0; },
        };
    }

    const safe = fn => { try { fn(); } catch (err) { console.error(err); } };

    // —— 锚点 ——

    // 滚到 URL 里的 #锚点。sticky 导航的让位由目标元素自己的 scroll-margin-top 负责。
    function scrollToHash() {
        let id = location.hash.slice(1);
        if (!id) return;
        try { id = decodeURIComponent(id); } catch { /* 保持原样 */ }
        document.getElementById(id)?.scrollIntoView({ block: 'start' });
    }

    // —— 路由实例 ——
    // 内部只保存三个易变状态：token（作废过期渲染）、page（当前页）、lastRendered（去重用）
    function createRouter({ nav, content }) {
        let token = 0;
        let page = { def: null, route: null, scope: null, renderId: 0 };
        let lastRendered = '';

        const sameRoute = () => location.pathname + location.search === lastRendered;
        // 不是本站认的 URL（比如手输的旧地址、?page=nope）就当首页
        const resolveRoute = () => routeOf(new URL(location.href)) || { page: 'posts' };

        // —— URL 出口：页面只能通过这两个函数碰 URL ——
        //   href(route)    生成站内 URL（格式只在 routeHref 里维护）
        //   replace(route) 只换地址、不重渲染（比如关掉游戏弹窗回到列表）
        // 两个都接收 route 对象，页面不需要拼字符串
        const url = {
            href: routeHref,
            replace: route => history.replaceState(null, '', routeHref(route)),
        };
        // 传给页面钩子的上下文：content/route/scope + URL 出口
        const pageCtx = (route, scope) => ({ content, route, scope, ...url });

        // render 抛错只记日志并返回 null：调用方保持原页面不动
        async function buildPage(def, route) {
            try { return await def.render(route, { href: url.href }); }
            catch (err) { console.error(err); return null; }
        }

        // 离开当前页：先给页面最后一次 unmount 的机会，再统一回收 scope
        function leavePage() {
            if (!page.def) return;
            if (page.def.unmount) safe(() => page.def.unmount(pageCtx(page.route, page.scope)));
            page.scope.destroy();
            page = { def: null, route: null, scope: null, renderId: 0 };
        }

        // 换掉当前页：拆旧页 → 画导航 → 换 DOM → 建新 scope 并挂载 → 记录路由
        function enterPage(def, route, view, renderId) {
            leavePage();
            renderNav(nav, route);
            content.replaceChildren(view);

            const scope = createScope();
            page = { def, route, scope, renderId };
            if (def.mount) safe(() => def.mount(pageCtx(route, scope)));

            setupGiscus();   // 全站共用一个 giscus 讨论串，守卫保证只注入一次
            lastRendered = location.pathname + location.search;
        }

        // 「渲染完成」= 新内容的第一帧之后：rendered 钩子、滚锚点/回顶、pageview
        function afterRendered(renderId, scroll) {
            if (page.renderId !== renderId) return;   // 等这一帧的期间已经换页了
            const { def, route, scope } = page;
            if (def.rendered) safe(() => def.rendered(pageCtx(route, scope)));
            if (location.hash) scrollToHash();
            else if (scroll) window.scrollTo(0, 0);
            if (window.gtag) gtag('event', 'page_view', { page_path: location.pathname + location.search });
        }

        async function render({ scroll = false } = {}) {
            const renderId = ++token;   // 先占号：早退也要作废正在路上的上一次渲染
            if (sameRoute()) { scrollToHash(); return; }

            const route = resolveRoute();
            const def = PAGES[route.page] || PAGES.posts;

            const view = await buildPage(def, route);
            if (renderId !== token || !view) return;   // 期间又导航了 / 渲染失败

            enterPage(def, route, view, renderId);
            requestAnimationFrame(() => afterRendered(renderId, scroll));
        }

        // 站内跳转：换 URL + 重渲染
        function go(url) {
            history.pushState(null, '', url);
            render({ scroll: true });
        }

        // URL 出口也暴露给装配层（目前只有 shell 用不到，留给以后）
        return { nav, content, render, go, current: () => page, ...url };
    }

    // —— 安装：站内链接拦截 ——

    function installLinkInterceptor(router) {
        // 只处理「普通左键点击」：外链 / 新窗口 / 下载 / 修饰键都放行
        const isPlainLeftClick = event =>
            !event.defaultPrevented && event.button === 0 &&
            !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

        function onDocumentClick(event) {
            if (!isPlainLeftClick(event)) return;

            const link = event.target.closest('a[href]');
            if (!link || link.target || link.hasAttribute('download')) return;
            if (link.getAttribute('href').startsWith('#')) return;

            const url = new URL(link.href);          // link.href 已经被 <base href="/"> 解析过
            if (!routeOf(url)) return;               // 不是站内路由（.md、图片、外链…），按普通链接走

            const to = url.pathname + url.search;
            if (to === location.pathname + location.search) {
                // 同一页：带 # 的锚点交给浏览器原生跳转（:target 生效、自己滚动、进历史记录），
                // 也就不会重渲染（重渲染会打断 MUSIC 正在播的歌）；没锚点就没必要重渲染，拦掉
                if (url.hash) return;
                event.preventDefault();
                return;
            }
            event.preventDefault();
            router.go(to + url.hash);
        }

        document.addEventListener('click', onDocumentClick);
    }

    // —— 安装：前进 / 后退 ——

    function installPopstate(router) {
        window.addEventListener('popstate', () => router.render());
    }

    // —— 安装：布局层（文档级）——
    // 整条 nav 挂成一张纹理：一个 WebGL 上下文，比每个链接各挂一个 canvas 省。
    // 它活一次，resize / 字体变化时 layout.refresh()（全拆再全挂），不随换页销毁。
    function installLayout(router, firstRender) {
        const layout = createScope();

        layout.effect(() => {
            const lib = globalThis.DomTexture;
            if (!lib || !lib.supported || !router.nav.firstElementChild) return;   // 导航还没渲染出来，下次 refresh 再试
            const fx = lib.apply(router.nav, {
                effect: 'chroma', split: 0.6, wave: 0.05, lens: 0.8,
                scan: 0, vignette: 0, edge: 0, animate: false,
                background: [0.961, 0.941, 0.910],   // nav 自带 --bg，透明处兜底同色
            });
            return () => fx.dispose();
        });

        let resizeTimer = 0;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                layout.refresh();
                const page = router.current();
                if (page.def && page.def.resize) {
                    safe(() => page.def.resize({ content: router.content, route: page.route, scope: page.scope, href: router.href, replace: router.replace }));
                }
            }, 150);
        });

        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout.refresh());

        // 第一次渲染完 nav 才有链接，这时再挂布局层
        firstRender.then(() => layout.refresh());
    }

    // —— 启动 ——

    function main() {
        const nav = document.querySelector('.home-link');
        const content = document.getElementById('content');
        if (!nav || !content) return;

        const router = createRouter({ nav, content });
        installLinkInterceptor(router);
        installPopstate(router);
        installLayout(router, router.render());
    }

    main();
})();
