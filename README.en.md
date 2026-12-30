# Bilibili Blocker

[简体中文](./README.md) | [繁體中文](./README.zh_TW.md)

[![Chrome users](https://badgen.net/chrome-web-store/users/egfeldkfhdbjcmpjbipdaafnopgpglje?label=Chrome%20users)](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
[![Firefox users](https://badgen.net/amo/users/bilibili-blocker?label=Firefox%20users)](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)

Block low-quality or unwanted content by account UID, with subscribed rules and custom blacklists and whitelists.

[Changelog](./CHANGELOG.en.md)

## Installation

- [Install for Chrome](https://chromewebstore.google.com/detail/bilibili-blocker/egfeldkfhdbjcmpjbipdaafnopgpglje)
- [Install for Firefox](https://addons.mozilla.org/zh-CN/firefox/addon/bilibili-blocker/)
- [Install for Edge](https://microsoftedge.microsoft.com/addons/detail/bilibili-blocker/opmgomhndfglgnbkbiijnknljnopfahc)
- [Join the Telegram group](https://t.me/bilibili_blocker)

## Screenshots

<p>
	<a href='./screenshots/1-popup-rules.png' target='_blank'><img src='./screenshots/1-popup-rules.png' alt='rules' width='200' /></a>
	<a href='./screenshots/2-popup-level-filter.png' target='_blank'><img src='./screenshots/2-popup-level-filter.png' alt='level filter' width='200' /></a>
	<a href='./screenshots/3-popup-blacklist.png' target='_blank'><img src='./screenshots/3-popup-blacklist.png' alt='blacklist' width='200' /></a>
	<a href='./screenshots/4-popup-whitelist.png' target='_blank'><img src='./screenshots/4-popup-whitelist.png' alt='whitelist' width='200' /></a>
	<a href='./screenshots/5-popup-settings.png' target='_blank'><img src='./screenshots/5-popup-settings.png' alt='settings' width='200' /></a>
	<a href='./screenshots/6-home.png' target='_blank'><img src='./screenshots/6-home.png' alt='home' width='200' /></a>
	<a href='./screenshots/7-space.png' target='_blank'><img src='./screenshots/7-space.png' alt='user space' width='200' /></a>
	<a href='./screenshots/8-vote.png' target='_blank'><img src='./screenshots/8-vote.png' alt='voting' width='200' /></a>
</p>

## Features

- **Precise UID-based blocking**: Identify content by account UID without the false positives caused by keyword matching.
- **Subscribed community rules**: Enable the rule categories you need and refresh the rule lists with one click.
- **Custom blacklist**: Block unwanted accounts directly from their profile pages, including accounts not covered by subscribed rules.
- **Custom whitelist**: Allow accounts matched by subscribed rules; whitelist entries take priority over subscribed rules.
- **Automatic default-username blocking**: Automatically block accounts whose usernames start with `iOS游客_` or `bili_`, except whitelisted accounts.
- **Community ratings and flags**: View color-coded five-star ratings, rating counts, and active or pending flags on profile pages, video pages, and unblocked video cards, with links to account details.
- **User levels and low-level blocking**: Show account Lv levels on video cards and video-page user cards, and optionally block accounts below a chosen level or rating (Lv0-Lv5; ratings from 0 to 5 stars with 0.1 precision, applied only after at least 3 ratings).
- **Follower counts and low-follower blocking**: Show follower counts on video cards and optionally block accounts below a chosen follower threshold (fixed stops 0 / 100 / 1000 / 10000 / 100000).
- **Local management**: Blacklists and whitelists are stored only in the browser and do not modify Bilibili's official block list.
- **Dynamic content support**: Automatically process content loaded after the initial page load.

## Blocking Rules

- [aislop](./rules/aislop.txt) - Low-quality AI-generated videos
- [aivoice](./rules/aivoice.txt) - AI voice content
- [clickbait](./rules/clickbait.txt) - Clickbait titles and thumbnails
- [copycat](./rules/copycat.txt) - Unauthorized reposts and clips
- [fakenews](./rules/fakenews.txt) - Fake news and conspiracy theories
- [finance](./rules/finance.txt) - Financial advice and scam risks
- [sales](./rules/sales.txt) - Sales pitches and product promotion
- [spam](./rules/spam.txt) - Spam content
- [superstition](./rules/superstition.txt) - Superstition and religion
- [troll](./rules/troll.txt) - Provocative and antagonistic content

## FAQ

### Why not use Bilibili's built-in block list?

- **Capacity limits**: Bilibili's official block list has a limited capacity, which is not enough to block large categories of unwanted accounts.
- **Account safety**: Adding many accounts to Bilibili's official list in a short period may trigger abuse detection. Bilibili Blocker only filters content locally and does not send block requests to Bilibili.

### Why not block by keywords?

- **False positives**: Legitimate educational content may contain words such as “AI” or “finance”.
- **Performance**: Keyword matching requires scanning video titles, while UID matching provides direct account-level filtering.
- **Maintainability**: UID lists are easier to review and maintain than large keyword lists.
