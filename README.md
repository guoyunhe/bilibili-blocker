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

- [aislop](./rules/aislop.txt) - AI 泔水（低质量的 AI 生成视频）
- [aivoice](./rules/aivoice.txt) - AI 配音
- [clickbait](./rules/clickbait.txt) - 标题党（用夸张标题或封面骗点击）
- [copycat](./rules/copycat.txt) - 搬运与切片（未授权）
- [fakenews](./rules/fakenews.txt) - 假新闻/阴谋论
- [finance](./rules/finance.txt) - 投资理财（无从业资质不负责任的理财投资教学、晒投资收益、宣传投资项目）
- [sales](./rules/sales.txt) - 推销带货（直播带货、软广恰饭、引流推销商品或课程）
- [spam](./rules/spam.txt) - 垃圾内容
- [superstition](./rules/superstition.txt) - 封建迷信、伪科学与宗教（包含算命占卜、鬼神玄学、无执业医师资格的医疗建议，不含历史科普类）
- [troll](./rules/troll.txt) - 对立引战

## FAQ

### 为什么不用 B 站自带的拉黑名单功能？

- **容量限制**。普通用户的黑名单上限 500 个，Lv6 加倍至 1000 个，即使是大 UP 也有 5000 个的上限。而垃圾账号多达数百万，单凭黑名单屏蔽，无法满足屏蔽一类内容的需求。
- **违规风险**。短时间内大量添加黑名单可能会被 B 站判定为恶意行为，导致封号。而 Bilibili Blocker 只会在本地屏蔽，不会对 B 站服务器造成任何影响。

### 为什么不使用关键字屏蔽？

- **误伤率高**。比如一些正规的科普视频也可能含有一些“AI”或“理财”等关键字，如果使用关键字屏蔽，可能会误伤这些视频。
- **性能问题**。关键字屏蔽需要对每个视频的标题进行全文/正则匹配，时间复杂度 O(N)，而 Bilibili Blocker 只需要对 UP 主 ID 进行匹配，时间复杂度 O(1)。
- **可维护性差**。关键字屏蔽需要不断更新关键字列表，验证极其繁琐，而 Bilibili Blocker 只需要维护 UP 主 ID 黑名单即可。
