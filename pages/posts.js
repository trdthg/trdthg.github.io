// 站点核心：文章数据 + 页面注册表。
//
// 数据（新文章加这里，旧的在 old-posts.js）：
//   { date: "YYYY-MM-DD", note: "文字" }                  —— 便签：列表显示「日期 全文」
//   { date: "YYYY-MM-DD", post: `Markdown` }              —— 短文章内联：标题自动取第一行 #（标题要唯一）
//   { date: "YYYY-MM-DD", title: "标题", file: "xxx.md" } —— 长文：内容在 .md 文件里，点开时才加载
//   { divider: "---" }                                    —— 分割线：原样显示，不用日期
//   disable: true                                       —— 任何条目都能加：正文藏起来只留标题，
//                                                          自己看时在 URL 后面加 ?disable=false 就正常显示
//                                                          （只是不在页面上露出来，正文仍在 posts.js / .md 里）
//   pin: 1                                                —— 置顶：数字越小越靠前；没写 pin 的按日期排
//
// 页面：每个页面一个 <页面名>.js，里面放 render 函数（返回 html`` 节点）。
// 挂载后的副作用（语法高亮、giscus、异步加载）写在对应 after 函数里。
// 挂载由 router.js 统一处理；document.title 固定为「呼呼大睡」，不随页面变。

// —— 数据 ——

const POSTS = [
    // —— 新文章（内联）——
    {
        date: "xxxx-xx-xx",
        disable: true,
        pin: 1,
        post:
`# 创造者之路

2026-09-26

失去了对技术的信仰后该做什么？退化为追逐感情的平庸的人？

我希望在沉沦之前至少能有过尝试，我要成为创造者！

-----

2026-09-27

我可能发现了转变的契机，我是一个没有梦想的人，在失去了对技术的信仰后，只能沉沦

但没有了信念，想法反而越来越多的涌现

我正在处于这十分困难的过渡时期，我收获了最好的朋友！

-----

2026-09-28

永不毕业 https://www.recurse.com/apply/retreat

都是幻觉 https://archive.org/details/kokyuu-lily_chou_chou?webamp=default

2026-12-14

陷入了漩涡，无法抽身，从 10 月开始，经过大量等待与失望，应该能消停一阵子了

最悲伤的节日

得到了两人的体验，我是幸运的，要做的事情还有很多，希望能快点实现，然后感谢

`
    },
    {
        date: "2026-12-16",
        post:
`# 练习创造一些拙劣的音乐还有什么意义？

本文旨在尝试回应下面的聊天内容

- AI 都能做了
- AI 学比你快

这种聊天对我而言总是跟质问一样，经常搞得我哑口无言，就好像在 AI 面前，什么想法都不重要，需要原地爆炸一样，虽然事实可能就是如此

> 此处我将成立 "地球爆炸教"，希望大家心中有信仰，衷心祈望地球早日爆炸

抛去前面的悲观看法，作为弱小的人类，我们能做好的事情只有好好生活，并在即使没有意义的情况下，也要继续生活下去，所以我会记录下一些想法：**如果我比不过 AI, 我为什么还要做？** (论题)

(理由 1)
本文标题中的音乐显然也可以替换为更加广泛的命题，比如艺术，下面这个视频以 AI 绘画作品夺冠在哲学领域讨论了什么是艺术 https://bili2233.cn/4wfz5CS

不过既然都涉及到了哲学，问题一定不会轻易解决的，里面给出了三种主流观点，翻译成大白话就是

1. 表达自我的
2. 让别人触动的
3. 被权力定义的

本文不会深入哲学话题，不过让我们套用上面三种主流观点尝试回答一下我们的论题

(结论 1)
1. 创作的拙劣音乐作品，可以表达我在某个领域的热爱，展示自己的品味
2. 创作的拙劣音乐作品，可以为我的朋友们/同好们带来喜悦，带来灵感，分享间接，引起共鸣
3. 拙劣的作品显然无法广泛传播并成为经典，但是通过努力，并添加一定的个人特色，也许可以变成特别的 "XXX 作品", 能够在部分群体间取得一定的认同

另外，你当然也可以说，"哦，这种过于拙劣的创造无法表达自我，也无法让别人触动，更无法被权力投掷一瞥", 它无法满足上面任意一种预期

要注意，在结论里面，主语并不是我，因为**做的目的并不是为了和 AI 较量什么**，不管作品的作者是纯手工的古人，无论使不使用 AI, 使用的比例有多大，个人意志是否在作品中占据主导地位，作者是否理解了它所创造的作品，都无关紧要

(理由 2)
接下来请读一下下面这个想法：

> 在这样的时代，有很多人可能会觉得练习画画还有什么意义。但我觉得，创作的基础终究还是从观察开始的。磨炼观察的眼光。
> https://x.com/lililjiliijili/status/2132121254417342673

(结论 2)
很可惜我无法找到更加有说服力的理由来让你接受上面这个想法，总之

我给出的结论是：**通过拙劣的模仿从而学会更加细致的观察，从而更好地面对生活**

(理由 3)
这里我们再扩展一个思考，音乐已经被原唱完美的演绎了，为什么还要有后面的人孜孜不倦的学习音乐，学习演奏乐器，演奏/唱一些已经存在的歌曲，使用拙劣的演奏技巧，演奏经过改编的不完整的曲子

我弹吉他虽然不是天天练习，不过时间跨度也有 >3 年了，练习一首曲子除了消磨时间之外，就是和音乐融为一体的时刻，身体伴随这音乐自然的摆动，这种时刻非常少，我只记得 2 次

(结论 3)
**通过更深入的全身心实践获得更深入的体验**

---

> 1. 因为最近在尝试读书，本文尝试套用了 "学会提问" 一书中的批判性思维的思考方式，标记了论题理由和结论三部分

===

(多余的感情)

2026-12-18 但是究竟为什么要更好地面对生活呢？

在我听音乐的时候能跟个曲子摇摆，当我在看同人作品是我能感受到作者心中的爱和共鸣
曾经爱在我心中传递，现在我关上了我的花园，重新打开是件费力气的事情，必须顶着寒风，撬开冰雪

如果自己感受不到爱，那就创造传递些东西

> 总之就是希望自己创造写东西让人们感受到爱，想要追寻爱，或者是已经找到爱，也能共同享受并加深爱

`
    },
    {
        date: "2026-11-28",
        post:
`# 一足先に桂林へ！実体験レポ

_探路_
_探路_
_探路_

折磨自己，顺便带着相机找点事做

## 爬山：象鼻山

### 到市区（从机场）

![飞机上看到的山](assets/images/guilin/10461127/DSC05316.webp)

下午一点半到达机场，从机场可以购买大巴车票直达市区

机场内就可以买，有自助机
![买车票](assets/images/guilin/10461127/DSC05320.webp)
车票半小时一班，我买的时候显示 2 点的已经售罄了，所以买了 2:30 的票
但是出去后发现等车的地方有工作人员，他们说等到发车，只要车上人没坐满就可以上车
发车时候车上实际还有 4-5 个空位，所以就上车了

机场到市区的景色没啥好看的，有一些山，但是因为和城市相连，拍照角度不是很好，而且桂林附近到处都是山，路上的东西实在没啥可以拍的

### 到机场（从双塔/桂林站附近）

打车 40 元左右，如果走高速要交 9 元

### 爬山

到达市区当天选择游览象鼻山，大巴到站的时候司机会大声说明

实际上刚下车的地方（景区外面）就可以看到象鼻山，有不少人直接在外面拍照

总之景区不大，2h 以内就可以逛完，有一大堆人，属于中国宝宝最常见最熟悉的景区感觉

门票免费这个确实不错

![象鼻山，探照灯](assets/images/guilin/10461127/DSC05395.webp)
![象鼻山，落石倾斜如何检测呢？](assets/images/guilin/10461127/DSC05408.webp)
![象鼻山，饿了，吃点冰豆花](assets/images/guilin/10461127/DSC05399.webp)
![象鼻山，上方视角](assets/images/guilin/10461127/DSC05381.webp)
![象鼻山，城市景观](assets/images/guilin/10461127/DSC05383.webp)
![象鼻山，树叶 1](assets/images/guilin/10461127/DSC05385.webp)
![象鼻山，树叶 2](assets/images/guilin/10461127/DSC05396.webp)
![象鼻山，进不去的塔](assets/images/guilin/10461127/DSC05402.webp)
![象鼻山，游泳的人](assets/images/guilin/10461127/DSC05406.webp)
![象鼻山，放生池吗？哈人](assets/images/guilin/10461127/DSC05419.webp)
![象鼻山，无聊 🥱](assets/images/guilin/10461127/DSC05347.webp)

## 爬山：伏彩山


### 象鼻山到伏彩山步行

象鼻山看完还没下山，所以顺便看看旁边的伏彩山，距离大概两公里，本来打算公交车，但是公交车太墨迹了，还不如步行过去比较快

路途中可以看到一座阁楼，塔什么的，可以看看，晚上都会亮，就随便拍了两张，感觉不好看，不发了

![象鼻山，大桥景观](assets/images/guilin/10461127/DSC05427.webp)

### 爬山

门票 20 块，有个洞里面有些佛像，但是对佛像无感，所以也不发了

![伏彩山，日落 虽然大家都拍过很多日落，前几天看了小王子音乐剧，小王子一天最多看了 44 次日落，那我再发一次也不为过吧（](assets/images/guilin/10461127/DSC05454.webp)
![伏彩山，岛](assets/images/guilin/10461127/DSC05464.webp)

## 市区：日月双塔

没啥好看的，就是个公园，中间有两座塔，靠近塔还要单独收费

公园有些人在唱歌啥的，没了，晚上散步消食路过可以瞅一眼

![桂林市区，塔](assets/images/guilin/10461127/DSC05477.webp)

## ~爬山：八角寨~

没爬成，美团上面提前一天买的票，但是说最少 5 人成团
然后当前会按照人数选择不同的车型，小巴中巴大巴

但是第二天去车站，发现完全没人，客服电话也打不通

然后只能临时更换目的地，另外尝试申请退款也失败了（-158 元）

**淡季前往非热门景区还是要多问问**

## 徒步：阳朔 (杨浦村 - 兴坪古镇 18km 徒步) 四渡漓江大圆满

去阳朔有多种巴士可选，但是要注意你要到的是阳朔还是杨浦村，两地相隔 1h 车程

- 我先无脑选择了一辆去阳朔的巴士 10 元
- 发现有更早出发的另一家巴士，换了另一家（30 元）
    - 然后这个需要在杨堤路口站下车，换乘另一辆蓝色巴士，但是没跟司机说，所以没停车，只得坐到终点
    - 到达终点，也可以直接换乘刚刚说的那一辆蓝色巴士（20 块），但是要走回头路，多浪费 1h

最终在下午 2 点才到达杨浦码头，整个徒步耗时约 4 个半小时

![杨浦村，第一次渡河的船，微信扫码一次 5 块](assets/images/guilin/10561128/DSC05511.webp)
![杨浦村，外国游客带着他的自行车就上来了](assets/images/guilin/10561128/DSC05525.webp)
![杨浦村，杨浦码头前的小亭子](assets/images/guilin/10561128/DSC05507.webp)

船长先生

![杨浦村，船长在吃饭](assets/images/guilin/10561128/DSC05524.webp)
![杨浦村，船长在洗手](assets/images/guilin/10561128/DSC05521.webp)
![杨浦村，船长的驾驶舱](assets/images/guilin/10561128/DSC05530.webp)

动物朋友们

![杨浦村，和前面的鸟](assets/images/guilin/10561128/DSC05516.webp)
![第一段徒步，猫猫](assets/images/guilin/10561128/DSC05549.webp)
![第一段徒步，修勾！](assets/images/guilin/10561128/DSC05536.webp)

随意拍的图，感觉第一个比较喜欢

![第二段徒步，找个角度](assets/images/guilin/10561128/DSC05556.webp)
![第一段徒步，山景](assets/images/guilin/10561128/DSC05543.webp)
![第一段徒步，山景 2](assets/images/guilin/10561128/DSC05562.webp)
![第一段徒步，水景](assets/images/guilin/10561128/DSC05581.webp)
![第一段徒步，桥](assets/images/guilin/10561128/DSC05547.webp)
![第一段徒步，便宜的吃](assets/images/guilin/10561128/DSC05552.webp)

## ~爬山：相公山，老寨山，泗水稽山，大面山~

我在徒步，所以都没时间爬，记一下给你们做参考

老寨山：说是野山，因为没有山顶都没有护栏，有悬崖

大面山：说是有村民围住收费，交 20 元作为私闯果园的赔偿
    - 交 20 元给登山杖（指一根竹竿）
    - 交 10 元不给登山杖

相公山：
    - 似乎好一些，看到有路牌指引，但是没人上去过，不知道真实啥情况

泗水稽山：
    - 纯野山，啥都没有，我在巴士到达杨浦村的路上看到了这座山，参考呆呆的阳朔徒步视频

### 景点：招摇谷（原漓江源大峡谷）

距离猫儿山游客中心大概 1km，可以提前下车前往此处景点，就是个山谷的溪流，和一些湖，还有竹林
以及一些山海经主题的雕塑

门票 40，但是买猫儿山车票的人跟我说她能用 25 给我搞到，到了景区门口发现是老年人 25

![玻璃水](assets/images/guilin/10661129/DSC05659.webp)
![竹叶](assets/images/guilin/10661129/DSC05666.webp)
![大门口](assets/images/guilin/10661129/DSC05631.webp)
![钟](assets/images/guilin/10661129/DSC05635.webp)
![竹林](assets/images/guilin/10661129/DSC05663.webp)
![水车](assets/images/guilin/10661129/DSC05640.webp)
![跷跷板？](assets/images/guilin/10661129/DSC05674.webp)
![屋檐 + 叶子](assets/images/guilin/10661129/DSC05676.webp)
![草](assets/images/guilin/10661129/DSC05683.webp)

### 爬山：猫儿山

前往猫儿山拍星星和拉丝星星，是本次游览的唯一目标！

从招摇谷回去再走 1km 就到了游览中心，在这里需要再坐车 1h 才能到达山顶的游客中心

很神奇的事这次完全没有晕车

上山路沿途的风景

![两棵铁杉树](assets/images/guilin/10761130/DSC05701.webp)
![想对焦到网纹](assets/images/guilin/10761130/DSC05703.webp)
![红军步道，可惜封住了](assets/images/guilin/10761130/DSC05706.webp)

猫儿山上的风景

![吃个甘蔗](assets/images/guilin/IMG_1831.webp)
![风车](assets/images/guilin/10761130/DSC05713.webp)
![草](assets/images/guilin/10761130/DSC05721.webp)
![影子](assets/images/guilin/10761130/DSC05723.webp)
![铁塔](assets/images/guilin/10761130/DSC05732.webp)
![广西广电](assets/images/guilin/10761130/DSC05736.webp)
![装修的什么建筑](assets/images/guilin/10761130/DSC05741.webp)
![乌龟](assets/images/guilin/10761130/DSC05744.webp)

露营的住宿环境

![当夜住宿，原本应该可以室外露营，但是当晚只有我一人选择露营，帐篷管理员打电话说晚上冷建议我在室内，被子防潮垫就在房间里自己拿，但是我怀疑他只是不想上班给我弄而已](assets/images/guilin/10761130/DSC05772.webp)
![室内露营的楼，破破烂烂的，似乎当前也有维修建筑的工人在使用](assets/images/guilin/10761130/DSC05747.webp)

![山顶日落](assets/images/guilin/10761130/DSC05760.webp)
![虚虚的](assets/images/guilin/10761130/DSC05750.webp)

拍摄星空

7 点多左右就上去了，9 点多下山
山顶有 10 级大风，温度只有 5 度，蹲了一个多小时，吹死我了

![唯一一个还算比较好的](assets/images/guilin/star1.jpg)
![勉强能看](assets/images/guilin/star2.jpg)
![也还行](assets/images/guilin/star3.jpg)
![就那样](assets/images/guilin/star4.jpg)

![另外感谢香蕉承担了支架的功能](assets/images/guilin/IMG_1841.webp)

## 吃吃

![快乐米粉，二两粉 5 块，加肉 5 块，一共 10 块](assets/images/guilin/10461127/DSC05467.webp)
![秋福米粉，同上，但多加了根肠，12](assets/images/guilin/10461127/DSC05487.webp)
![吃吃，猫儿山游客中心旁边的米粉，凑合吃一下，味道其实也差不多，但是有点稀了，不够干，吃的不爽](assets/images/guilin/10661129/DSC05686.webp)
![依然是猫儿山游客中心旁边的米粉，换了宽粉，感觉非常不错，我更爱吃宽的](assets/images/guilin/IMG_1862.webp)
![全季酒店为什么有港式菠萝包？](assets/images/guilin/10461127/DSC05494.webp)
![全季的米粉拉完了](assets/images/guilin/10561128/DSC05606.webp)
![飞机上的米粉，更拉完了，就想煮烂的面条](assets/images/guilin/IMG_1867.webp)

## 其他散图

![伟大的领袖毛主席万岁！](assets/images/guilin/10561128/DSC05560.webp)
![外出学习！](assets/images/guilin/10661129/DSC05623.webp)
![科技徒步！](assets/images/guilin/10561128/DSC05566.webp)
![有趣！](assets/images/guilin/10561128/DSC05561.webp)

## 碎碎念

带着相机的好处：有理由永远东张西望，不说话也不会尴尬
放弃写这篇文章：第二天就不想写了，不过第三天想到目标本来就不是玩，是替读者探路，所以一定要写完

`
    },
    {
        date: "2026-09-20",
        post:
`# [WIP] C/Rust 实现热更新的若干方法

> 也不知道什么时候能写完，有机会也应该写一个类似的 mini-jit

就是说，大家都爱舒服的调试，完善的轻松的开发调试过程能让人心情舒畅，在 C 里面还有 Rust 里面很难让人心情舒畅

这里总结了我看到的两种方法

## dlopen

把你的程序完全搞成库，外面包一层大概这样的东西就行了

\`\`\`c
InitWindow()
var lib = ...
while {
    if changed(build/libyougame.so) // 自动检查库是否变了
     | keyPressed("R")              // 或者如果你想手动触发的话
    {
        lib = dlopen("./build/libyougame.so");
    }
    lib.update()
}
\`\`\`

    更多内容参考 Tosding 的这个视频 https://www.youtube.com/watch?v=Y57ruDOwH1g

    另外在这里你可以找到 Tsoding 的非常风格化的企鹅桌面壁纸 https://penger.city/

## Subsecond

来自 Rust 一个叫做 [Dioxus](https://github.com/dioxuslabs/dioxus) 的跨平台 UI 框架提供了热重载功能
我从这框架刚开源 2 个月就看到了，当时以为这个项目就跟大多数普通的开源项目一样，一段时间之后就会沉寂。
没想到 3 4 年过去后，甚至还活的越来越好了，里面提供了一个叫做 Subsecond 的热重载框架，目前已经被 Rust 生态中的多个项目采用

> 这里还有一些 开源项目理念 的争执 [iced 作者想要使用 subsecond 但是直接 fork 了整个仓库] https://github.com/bevyengine/bevy/issues/19296

很遗憾的是，研究了几个小时，我认为这个东西与 dlopen 并没有什么本质上的区别，只不过 subsecond 做了更多工程化用于生产

- 更自动化，更细粒度
- 跨平台，subsecond 要面对不同操作系统的安全限制，甚至为 wasm 实现了动态链接器，因为 wasm 根本没有 dlopen

## detour

另外一种思路，修改运行时内存，在原函数的开头放一个 jmp 指令跳到新函数的位置

(安卓的动态插装工具 frida 也采用了类似的技术)

1. 创建一个函数

2. 修改 jump

## live++

商业化工具解决的难点

`
    },
    {
        date: "2026-09-16",
        post: `# V8 引擎作者搞的项目怎么也黄了

        https://github.com/toitlang/toit

        非常优雅的演示视频，非常高的性能，非常独特的设计思路，使用了一个特定的语言

        我猜想它没火起来的主要原因还是因为它自创了一个新语言
        - 新语言学习门槛太高
        - 无法兼容现有硬件生态，开发板只是披萨饼皮，谁会到餐厅只吃饼皮呢？

        > “这里的比萨面皮尝起来不像我吃过的任何面皮，倒像是印度烤饼，柔软耐嚼，却特别薄……我一向认为谈到比萨饼皮，我们一生只有两种选择——薄而脆，或者厚而软。怎知这世上有一种薄而软的饼皮？神圣的上帝！薄、软、韧、黏、好吃、耐嚼、咸味的比萨天堂。”

        作者想要从语言，虚拟机层面优化嵌入式应用，没毛病，但看起来大家并不太关心这一点

        我有一些让它能复活的想法，但似乎也均不可行

        1. 在上面加一层 Python 子集的解释器
        - 但是这样可能会因为 python 的语言特性 (过于动态) 导致原本的设计思路无法起到很好的加速效果，最终沦落为跟 PyPy 对于 CPython 的情形

        2. 放弃这个项目，把里面的设计思路引入 MicroPython, 加速 MicroPython, 打不过就加入。
        - 但是 MicroPython 好像也在推进自己的加速方案，对添加了装饰器的函数，直接编译为原生代码
        - toit 的 VM, 沙箱等的内存占用过高？

        ---

        2026-12-14 更新

        似乎只是创始人推出了，但是项目本身似乎非常有韧性，前段时间发布了 2.0 版本，祝他们好运
        `
    },
    {
        date: "2026-09-08",
        post: `# 雪

        关于博客的若干想法

        1. 希望左下角有一团篝火
        2. 希望能随春夏秋冬昼夜交替展现青草，日光，落叶与雪

        ![雪](assets/images/2025-12-13-snow.webp)

        bgm: Madoka 的迷你钢琴辑 https://downloads.khinsider.com/game-soundtracks/album/kimagure-orange-road-madoka-piano-files

        - - - - - - - - -

        好看的 homepage 太多了，翻了几天也没看完
        - https://keningzhu.com/
        - https://www.minkyu.me/page/website/links

        刚刚给 GAME PAGE 添加了单独的像素字体，真不错
        `
    },
    {
        date: "2026-09-07",
        post: `# 烦，近期总结

网站还是要做，前几天看了好多 finger 博客，他们的都好有意思，我也得想写有意思的东西放这个网站上

这次干脆把居中对齐也删了

加上了 GAME / MUSIC / PHOTO 三个板块，希望未来能填充的满满的

---------

感觉还是要写一些技术博客 (可能是 game dev 相关)... 或者应该叫做稿子
不一定只是读的，也许是要做视频的，向外输出一些东西

但是用来读的和用来说的稿子风格一定也是不一样的
. . . . .

怎么做呢？

----------

看完了橙路，每天一集看了三个月，专辑听了不知道多少遍 https://www.bilibili.com/video/BV1e54y1R78o 电影里面没有出现萨克斯挺可惜的

好听就是好看

---------

最近在尝试读尼采的 <查拉图斯特拉如是说> 感觉还挺有意思的，虽然每一章读两遍才能大概读懂

对了，我特地先读了 "朋友" 一章后才从回到序章开始看

配着 https://www.bilibili.com/video/BV1is4y1z7Wy 单曲循环很舒服

---------

买了个电钢琴，... 写点啥呢？弹会个两三首再说吧

总之，现在就是，调式好麻烦

`
    },
    {
        date: "2026-05-19",
        note: "给博客加了 giscus 评论，顺便实验便签功能 ✏️"
    },
    {
        date: "2026-05-08",
        post: `# 学一下 MCP, 好像还挺有意思的

今天看了视频 [［引擎日志］Python 写的游戏引擎，能比 Unity 更快么？](https://www.bilibili.com/video/BV1dSRkBnEXU) 感觉里面的 AI 集成设计很好

游戏编辑器支持了 MCP. 游戏编辑器需要大量上下文，除了运行时信息，比如场景结构，运行时错误，还有某些状态在当前状态下是否运行

MCP 自描述能力。MCP 里面提供了系统说明，在遇到复杂任务时，Agent 会被 **强制要求先学习，后工作** (先调用教程工具学习内容，教程工具返回临时 token, 调用相关工具出示 token) 流程的约束性 **先考证，凭证上岗**

自进化，操作路径如果重复，则会自己在引擎内部定义一些工具，还会推荐下一个工具 (感觉类似 hermes 自动总结 skill)

超越了静态的接口列表

思考

MCP 相比 cli 或者 api 是一个有状态的环境？但是 MCP 现在也支持无状态

1. 默认提供接口列表，或者叫标准化的发现机制

2. 返回格式固定，包括：tool, 提示词模版，资源

3. 反向控制，这个应该就是上文中 强制要求先学习，后工作 的实现原理？`
    },
    {
        date: "2026-05-06",
        post: `# 重新启动博客

这里是重新启动的第一篇博客

抛弃了各种框架，css 考虑等等

仅仅是有一个记录的地方，希望在 tg 上写，用 hermes 推送更新

随即思考不记录下来的话就会忘了，希望找个地方记录一下`
    }
];

// 合并新文章和旧文章；排序见下面 pinOf
const ALL_POSTS = [...POSTS, { divider: "下面的是部分旧的博客文章，主要是 Rust 技术博客翻译" }, ...OLD_POSTS];

// 置顶顺序：pin 数字小的在前，没写 pin 的算最后；pin 相同（或都没写）再按日期倒序。
// 数组里有分割线那种没日期的条目：上面两条都比不出大小，靠 sort 的稳定性留在原位。
const pinOf = entry => entry.pin ?? Infinity;
const SORTED_POSTS = [...ALL_POSTS].sort((a, b) => {
    if (pinOf(a) !== pinOf(b)) return pinOf(a) - pinOf(b);
    return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
});

// —— 小工具 ——

// 取内联文章标题：正文第一行的 # 标题
function postTitle(md) {
    const m = md.match(/^#\s+(.+)$/m);
    return m ? m[1].trim() : '(无标题)';
}

// 取条目标题（note 没有标题）
function entryTitle(entry) {
    if (entry.post) return postTitle(entry.post);
    if (entry.title) return entry.title;
    return '(无标题)';
}

// 标记了 disable 的条目默认只露标题（未写完的草稿）。“?disable=false 就显示”是留给自己看的后门，
// 不写在页面上——谁要是知道这个参数，也能看到草稿，这只是遮挡，不是保护。
function isHidden(entry) {
    return Boolean(entry.disable) && new URLSearchParams(location.search).get('disable') !== 'false';
}

// 藏起来的文章：只给标题，不加载正文
function renderHidden(entry) {
    return html`
        <h1>${entryTitle(entry)}</h1>
        如果你依然想触碰的话...
    `;
}

// giscus 评论：全站共用一个讨论串（mapping=specific），router 在每次渲染后调用；
// childElementCount 守卫保证 iframe 只注入一次，SPA 导航下跨页面持久存在。
// data-loading="lazy"：评论区在首屏之下，不滚到那里就不初始化这个跨域 iframe。
function setupGiscus() {
    const container = document.getElementById('giscus-container');
    if (!container || container.childElementCount) return;

    container.append(html`
        <script src="https://giscus.app/client.js"
            data-repo="trdthg/trdthg.github.io"
            data-repo-id="MDEwOlJlcG9zaXRvcnkzNjQ4MzQ1ODY="
            data-category="Announcements"
            data-category-id="DIC_kwDOFb7vGs4C9W1e"
            data-mapping="specific"
            data-term="All"
            data-strict="0"
            data-reactions-enabled="1"
            data-emit-metadata="0"
            data-input-position="bottom"
            data-theme="preferred_color_scheme"
            data-lang="zh-CN"
            data-loading="lazy"
            crossorigin="anonymous"
            async
        ></script>
    `);
}

// —— 文章列表 / 文章正文 ——

// 给正文节点加上日期：放在标题（第一个 h1）下面，正文没有标题时放最前面
function withPostDate(entry, nodes) {
    const frag = document.createDocumentFragment();
    frag.append(nodes);
    const date = html`<p class="post-date"><time datetime=${entry.date}>(${entry.date})</time></p>`;
    const title = frag.querySelector('h1');
    if (title) title.after(date);
    else frag.prepend(date);
    return frag;
}

let currentEntry = null; // render 时记住当前文章，after 里用

async function renderPosts(route, { href }) {
    const postId = route.post;

    if (postId) {
        // 显示指定文章（postId 就是文章标题）
        currentEntry = ALL_POSTS.find(e => (e.post || e.file) && entryTitle(e) === postId) || null;
        if (!currentEntry) return html`<p style="color:red;">文章未找到。</p>`;
        if (isHidden(currentEntry)) return renderHidden(currentEntry);   // 草稿：只露标题
        if (currentEntry.file) return html`<p>加载中…</p>`;   // 长文/旧文，after 里异步加载
        return withPostDate(currentEntry, renderMD(currentEntry.post));   // 内联短文，直接出节点
    }

    // 文章列表
    currentEntry = null;
    return html`
        <div id="post-list">
            ${SORTED_POSTS.map(entry => {
                if (entry.divider) return html`<div class="divider">${entry.divider}</div>`;
                if (entry.note) return html`<p>${entry.date} ${entry.note}</p>`;
                const title = entryTitle(entry);
                return html`<p><a href=${href({ page: 'posts', post: title })}>${entry.date} ${title}</a></p>`;
            })}
        </div>

        <p>
            [给 Hermes 或者我自己的 Note]
            <br />
            - 新内容只需在 <i>posts.js</i> 里加一条记录：{ date, note }、{ date, post }（内联）、{ date, title, file }（长文）或 { divider: "..." }（分割线，原样显示、不用日期），会自动按日期排序。
            <br />
            - 快速跳转到代码 <a href="https://github.com/trdthg/trdthg.github.io">https://github.com/trdthg/trdthg.github.io</a>
        </p>
    `;
}

// 渲染后的副作用：语法高亮、异步加载长文、注入 giscus
function mountPosts({ content }) {
    if (currentEntry) {
        // 藏起来的草稿：正文压根不加载（file 的也不 fetch）
        if (isHidden(currentEntry)) return;
        if (currentEntry.file) {
            // 长文/旧文：内容在单独 .md 文件里，点击时才加载。
            // entry 先存下来：SPA 导航很快，fetch 回来时可能已经换页了，那就别往 content 里塞了
            const entry = currentEntry;
            fetch(entry.file)
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
                .then(md => {
                    if (currentEntry !== entry) return;
                    content.replaceChildren(withPostDate(entry, renderMD(md)));
                    if (window.hljs) hljs.highlightAll();
                })
                .catch(err => {
                    if (currentEntry !== entry) return;
                    content.replaceChildren(html`<p style="color:red;">文章加载失败：${err.message}</p>`);
                });
            return;
        }
        // 内联短文
        if (window.hljs) hljs.highlightAll();
    }
}

// —— 文章页组件 ——
// 其他页面在各自的 <页面名>.js 里（game.js / music.js / photo.js / about.js）
