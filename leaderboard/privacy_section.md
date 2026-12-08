# Draft: privacy-policy changes for the online leaderboard (NOT APPLIED)

Apply to `docs/privacy.html` in the **same release** that sets `PROD_URL` in `site/leaderboard.js`, with a new
effective date. Until then the current page stays true for every shipped build. The Android app is unchanged
(no INTERNET permission, no leaderboard), so its statements stay as they are; only the web part changes.

## Edits

1. Intro sentence (zh / en): change the blanket "不收集、不上传、不分享任何个人信息" / "collects, uploads and shares no
   personal information" to say this holds **unless you turn on the optional online leaderboard on the web
   version**, and link to `#leaderboard`.
2. 「我们收集的信息」 / "Information we collect": "None, unless you turn on the online leaderboard (web version only,
   below)."
3. Insert the section below after 「网页版」 / "Web version" in each language.
4. 「儿童」 / "Children": add that the leaderboard asks only for a nickname, which should not be a real name.
5. Effective date → the launch date.

## 中文

```html
<h3 id="leaderboard">在线排行榜(可选,仅网页版)</h3>
<p>网页版有一个默认关闭的在线排行榜。只有你在"设置 → 在线排行榜"里打开开关并填写昵称后,游戏才会联网;关闭后不再发送任何数据。Android 版没有这个功能。</p>
<ul>
  <li><strong>发送的内容:</strong>你填写的昵称(请不要使用真实姓名)、游戏在你打开开关时随机生成的玩家编号、通关的任务与难度、用时、击毁数、射击与命中数、造成与承受的伤害、剩余装甲、评级、挑战词条和机体配装,以及每日挑战的地图参数。不包含账号、邮箱、设备标识符或位置。</li>
  <li><strong>只上传胜利的成绩</strong>,每个排行榜每位玩家只保留最好的一条。昵称、用时和配装会公开显示在排行榜上;玩家编号不公开。</li>
  <li><strong>服务方:</strong>排行榜运行在 Cloudflare Workers 和 Cloudflare D1 数据库上。Cloudflare 作为基础设施服务方会按其隐私政策处理请求(包括 IP 地址)。</li>
  <li><strong>IP 地址:</strong>只用于防刷榜限流,在服务器上与一个保密的随机值一起做单向哈希后保存,最多保留 24 小时;原始 IP 地址不会被保存。</li>
  <li><strong>保存期限:</strong>成绩一直保存到你删除为止;我们可能删除明显作弊的成绩。</li>
  <li><strong>删除:</strong>在"设置 → 在线排行榜"里点"删除我的成绩",会立即从服务器删除这台设备上传过的全部成绩,并忘记玩家编号。</li>
  <li>不用于广告、统计分析或任何其他用途,也不会出售或分享给第三方。</li>
</ul>
```

## English

```html
<h3 id="leaderboard-en">Online leaderboard (optional, web version only)</h3>
<p>The web version has an online leaderboard that is off by default. The game goes online only after you switch it on under Settings → Online leaderboard and choose a nickname; once you switch it off, nothing more is sent. The Android app does not have this feature.</p>
<ul>
  <li><strong>What is sent:</strong> the nickname you choose (please don't use your real name), a random player id the game creates when you switch the leaderboard on, the mission and difficulty you cleared, time, kills, shots and hits, damage dealt and taken, armour left, rank, modifiers and loadout, and the daily challenge's map parameters. No account, e-mail, device identifier or location.</li>
  <li><strong>Only wins are uploaded</strong>, and each board keeps only your best entry. Nicknames, times and loadouts are shown publicly on the board; player ids are not.</li>
  <li><strong>Provider:</strong> the leaderboard runs on Cloudflare Workers and a Cloudflare D1 database. Cloudflare processes requests (including IP addresses) as an infrastructure provider under its own privacy policy.</li>
  <li><strong>IP addresses</strong> are used only for rate limiting. The server stores a one-way hash of the address combined with a secret random value, for at most 24 hours; the raw address is never stored.</li>
  <li><strong>Retention:</strong> scores are kept until you delete them; we may remove scores that are clearly cheated.</li>
  <li><strong>Deletion:</strong> Settings → Online leaderboard → "Delete my scores" immediately removes every score uploaded from this device and forgets the player id.</li>
  <li>The data is not used for advertising, analytics or anything else, and is not sold or shared.</li>
</ul>
```

The in-game links open `privacy.html#leaderboard` (Chinese) or `privacy.html#leaderboard-en` (English); keep those ids.

## Store listings

- `android/store/listing.md`: no change while the APK stays offline.
- WeChat: no change (the mini-game has no leaderboard; the friend ranking via 关系链 would be a separate review).
