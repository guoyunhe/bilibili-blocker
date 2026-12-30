# Bilibili Blocker

[English](./README.en.md) | [繁體中文](./README.zh_TW.md)

[![Chrome users](https://badgen.net/chrome-web-store/users/egfeldkfhdbjcmpjbipdaafnopgpglje?label=Chrome%20users)](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
[![Firefox users](https://badgen.net/amo/users/bilibili-blocker?label=Firefox%20users)](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)

按账号 UID 屏蔽低质量或不感兴趣的内容，支持订阅规则和自定义黑名单、白名单。

[更新日志](./CHANGELOG.md)

## 下载安装

- [下载 Chrome 插件](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
- [下载 Firefox 插件](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)
- [下载 Edge 插件](https://microsoftedge.microsoft.com/addons/detail/bilibili-blocker/opmgomhndfglgnbkbiijnknljnopfahc)
- [加入 Telegram 群组](https://t.me/bilibili_blocker)

## 屏幕截图

<p>
	<a href='./screenshots/1-popup-rules.png' target='_blank'><img src='./screenshots/1-popup-rules.png' alt='规则' width='200' /></a>
	<a href='./screenshots/2-popup-level-filter.png' target='_blank'><img src='./screenshots/2-popup-level-filter.png' alt='等级过滤' width='200' /></a>
	<a href='./screenshots/3-popup-blacklist.png' target='_blank'><img src='./screenshots/3-popup-blacklist.png' alt='黑名单' width='200' /></a>
	<a href='./screenshots/4-popup-whitelist.png' target='_blank'><img src='./screenshots/4-popup-whitelist.png' alt='白名单' width='200' /></a>
	<a href='./screenshots/5-popup-settings.png' target='_blank'><img src='./screenshots/5-popup-settings.png' alt='设置' width='200' /></a>
	<a href='./screenshots/6-home.png' target='_blank'><img src='./screenshots/6-home.png' alt='首页' width='200' /></a>
	<a href='./screenshots/7-space.png' target='_blank'><img src='./screenshots/7-space.png' alt='用户空间' width='200' /></a>
	<a href='./screenshots/8-vote.png' target='_blank'><img src='./screenshots/8-vote.png' alt='投票' width='200' /></a>
</p>

## 功能特性

- **按 UID 精准屏蔽**：基于账号 UID 识别内容来源，避免关键词匹配带来的误伤。
- **订阅社区规则**：按需启用不同类型的屏蔽规则，并支持一键刷新规则列表。
- **自定义黑名单**：在用户空间页直接屏蔽不感兴趣的账号，规则之外的账号也可以单独管理。
- **自定义白名单**：对订阅规则命中的账号进行放行，白名单优先级高于订阅规则。
- **自动屏蔽默认用户名**：自动屏蔽用户名以 `iOS游客_` 和 `bili_` 开头的账号，白名单除外。
- **社区标记**：在用户空间页、视频页和未屏蔽的视频卡片查看服务器上的账号标记（区分已生效与未生效）与彩色五星评分（含评分数量），并可前往账号详情页。
- **Lv 等级与低等级屏蔽**：在视频卡片和视频页用户卡片展示账号 Lv 等级，可在“等级过滤”中屏蔽低于指定等级或评分的账号（覆盖 Lv0-Lv5，评分 0-5 星支持 0.1 精度，且至少 3 人评分后才参与评分屏蔽）。
- **粉丝数展示与低粉丝屏蔽**：在视频卡片展示账号粉丝数，可在“等级过滤”中屏蔽粉丝数低于指定阈值的账号（固定刻度 0 / 100 / 1000 / 10000 / 100000）。
- **本地化管理**：黑名单和白名单仅保存在浏览器本地，不会修改 Bilibili 账号的官方黑名单。
- **动态内容支持**：自动处理页面加载后出现的新内容，适配 Bilibili 的动态页面结构。

## 屏蔽规则

### AI

- **AI 短剧**：主要由 AI 生成的剧情片，非真人拍摄、人工作画、人工建模
- **AI 配音**：视频人声为 AI 读稿；文案有明显 AI 痕迹；AI 翻译字幕和配音
- **AI PPT**：AI 生成的类似 PPT 幻灯片播放效果的视频
- **AI 伪人**：AI 数字人主播；由 AI 托管的账号
- **AI 音乐**：使用 AI 生成或改编的音乐

### 质量

- **搬运**：直接搬运或剪辑他人创作的内容，没有自己的二次创作
- **标题党**：使用虚假、夸张的标题或封面诱导点击，与实际内容不符
- **泔水**：质量低，流水线批量生产，账号矩阵滥发
- **假新闻**：夸大不实片面误导的新闻报道；阴谋论；编故事
- **迷信**：算命占卜、鬼神玄学及无执业医师资格的医疗建议，不含历史科普
- **伪科普**：披着科普的外壳、借用科学术语/专家形象/研究资料作为包装，但内容不符合科学共识、刻意歪曲、断章取义、夸大结论、偷换概念、误导受众

### 冲突

- **攻击引战**：攻击网暴个人或群体，挑起不同群体间对立，无脑吹捧某个对象，并用片面虚假理由贬低其他同类
- **冒充**：盗用他人视频，冒充他人身份，骗取利益
- **下大棋**：以长远宏大布局为名义，回避具体论证、终止质疑，用宏大叙事消解当下问题与个体代价
- **炫富**：炫耀财富、奢华生活；通过撒钱、悬赏来制造节目效果
- **种族主义**：宣扬种族优越性，攻击其他种族，分裂国家

### 利益

- **兼职副业**：以做兼职赚钱、副业项目为名义引流骗钱
- **教培卖课**：技能培训，考编考研，推销付费课程，教程资料，相关 App 等
- **恰饭测评**：创作者接受品牌方付费赞助或商业合作，并以产品体验、对比或评测的形式呈现的广告视频
- **情感导师**：以婚恋、情感咨询、挽回教学等名义，通过虚假人设、结果承诺、操控套路、性别对立、隐私泄露、违规引流或欺诈收费
- **投资理财**：无资质的投资理财建议；展示投资收益；宣传投资项目；
- **营销引流**：视频主要以推销购买商品为目的，引流到第三方站点；不包含恰饭的商业测评

### 性别

- **擦边男**：男性内容，包含上身裸露及挑逗动作、刻意特写等性暗示擦边元素，低俗不雅
- **福利姬**：擦边引流站外；出售色情图包；付费加好友
- **男娘**：生理男性、偏向女性化打扮气质（男扮女装）
- **男同**：男同性恋情节或暗示，耽美，腐向；不包含男娘
- **照骗**：过度使用美颜、丰胸、收腰、拉腿等滤镜；使用胸垫、束腰、臀垫等物理外挂

### 未分组

- **洗脑**：片面极端观点洗脑 PUA；无实际意义的心灵鸡汤、贩卖焦虑；缺乏依据的人性玄学、人际观点
- **虚拟主播**：使用虚拟形象和变声器的视频博主（VTuber）
- **娱乐八卦**：粉丝向内容，娱乐八卦新闻
- **宗教**：宣扬宗教观点，修行

## FAQ

### 为什么不用 B 站自带的拉黑名单功能？

- **容量限制**。普通用户的黑名单上限 500 个，Lv6 加倍至 1000 个，即使是大 UP 也有 5000 个的上限。而垃圾账号多达数百万，单凭黑名单屏蔽，无法满足屏蔽一类内容的需求。
- **违规风险**。短时间内大量添加黑名单可能会被 B 站判定为恶意行为，导致封号。而 Bilibili Blocker 只会在本地屏蔽，不会对 B 站服务器造成任何影响。

### 为什么不使用关键字屏蔽？

- **误伤率高**。比如一些正规的科普视频也可能含有一些“AI”或“理财”等关键字，如果使用关键字屏蔽，可能会误伤这些视频。
- **性能问题**。关键字屏蔽需要对每个视频的标题进行全文/正则匹配，时间复杂度 O(N)，而 Bilibili Blocker 只需要对 UP 主 ID 进行匹配，时间复杂度 O(1)。
- **可维护性差**。关键字屏蔽需要不断更新关键字列表，验证极其繁琐，而 Bilibili Blocker 只需要维护 UP 主 ID 黑名单即可。
