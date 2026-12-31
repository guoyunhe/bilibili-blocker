# Changelog

## 0.17.0 - 2026-12-31

### Improved

- Compact the rating display on video cards to `★3.2`, removing the space after the star and the rating count.
- Format follower counts on video cards compactly (for example `1.2万粉`), truncating counts of 100,000 or more to whole units (for example `357万粉`).

## 0.16.0 - 2026-12-30

### Added

- Display account follower counts on video cards and support blocking low-follower accounts by follower count (fixed stops 0 / 100 / 1000 / 10000 / 100000).
- Account links on profile pages now include the current follower count so the server can keep account information in sync.

### Improved

- Add notes about data sources and applicability under the level and rating filters.

## 0.15.0 - 2026-12-28

### Added

- Display account Lv level icons on video cards and video-page user cards, fetching levels from the server account API.
- Add a Level Filter tab in the popup with an SVG-tick slider to block accounts below the selected level (covering Lv0-Lv5).
- Block accounts by rating using a 0-5 star slider with 0.1 precision, applied only when the account has at least 3 ratings.
- Show the current extension version in the popup header.

### Improved

- Account page links now include the current level so the server can keep account information in sync.
- Improve popup tab layout by removing counters and text wrapping, and add a "New" badge to the Level Filter tab.

### Fixed

- Fetch level data without credentials to reduce account risk.

## 0.14.0 - 2026-12-27

### Added

- Account links now include the current username so the server can keep account information in sync.
- Community flags now distinguish active (score >= 3) and pending (score 1–2) states.

### Improved

- Unified flag list rendering and styling across pages, with CSS injected through WXT.

## 0.13.0 - 2026-12-24

### Added

- Automatically block accounts whose usernames start with `iOS游客_` or `bili_` on video cards, video pages, and profile pages, except whitelisted accounts.

## 0.12.0 - 2026-12-16

### Added

- Show community ratings and flags in the video page uploader info panel, with rating and flag links opening account details.
- Sync your sign-in state from the Bilibili Blocker website to the extension when signed in.

### Improved

- Unify rating and flag rendering and account links across the extension.
- Show rule descriptions on hover in the popup rule list.

## 0.11.0 - 2026-11-08

### Added

- Show community ratings and flags for unblocked video-card publishers. Ratings use a color-coded five-star scale with the rating count and link to account details.

### Improved

- Sort popup rule sources by rule code.

## 0.10.2 - 2026-11-04

### Added

- Added dark mode to the popup, automatically following the system theme.

### Fixed

- Recognize UIDs from profile links with a language prefix.

## 0.10.1 - 2026-10-31

### Fixed

- Detect the publisher in collaborative videos where the uploader is listed as staff.

## 0.10.0 - 2026-10-25

### Added

- Added the ability to block video publishers, with blacklist and whitelist management in the popup.
- Added user flags and scores to profile pages, and improved flag submission and blocked-status interactions.

### Improved

- Improved user-list loading, scrolling, and blocked-status updates.

## 0.9.0 - 2026-10-20

### Added

- Automatically hide video cards posted by deactivated accounts.

## 0.8.0 - 2026-10-18

### Changed

- Hide blocked creators' video cards instead of blurring them, including their outer feed cards.

### Fixed

- Treat missing account flags as empty data and keep fetch errors out of the profile page.

## 0.7.0 - 2026-10-17

### Added

- Show server-provided account flags and scores on user profile pages, with a link to submit a flag on the server.

## [0.6.0] - 2026-09-13

### Added

- Added the `sales.txt` rule for livestream sales, sponsored content, and promotions for products and courses.

### Rules

- Updated the `aislop.txt`, `clickbait.txt`, `copycat.txt`, and `finance.txt` rule lists.

## [0.5.0] - 2026-09-08

### Added

- Added settings to hide paid content cards, livestream cards, and recommendation carousels on the home page.

## [0.4.0] - 2026-09-07

### Added

- Added local custom blacklists and whitelists that store UIDs and usernames, with whitelist entries taking priority over subscribed rules.
- Added Blacklist and Whitelist tabs to the popup to view and remove custom entries.
- Added a block button and blocked-status indicator to Bilibili user profile pages.

## [0.3.0] - 2026-09-02

### Added

- Added the `copycat.txt` rule for unauthorized reposts and clips.
- Added the `fakenews.txt` rule for fake news.
- Added the `finance.txt` rule for irresponsible financial advice.
- Added the `superstition.txt` rule for superstition.

## [0.2.0] - 2026-09-01

### Added

- Added the `troll.txt` rule for antagonistic content.
- Added the `aivoice.txt` rule for AI-generated voice content.
- Added the `catfish.txt` rule for phishing content.
- Added rule ID counts to show the coverage of each rule.

## [0.1.0] - 2026-08-29

### Added

- Added the `clickbait.txt` rule for clickbait videos.
- Added the `aislop.txt` rule for low-quality AI-generated content.
