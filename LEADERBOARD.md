# Online leaderboard: design note (2026-12-08)

Status: **backend chosen (Cloudflare Workers + D1, 2026-12-08), built and tested locally; not deployed.**
No Cloudflare account exists yet, and the shipped builds (GitHub Pages, Artifact, APK, WeChat) behave exactly as
before: the client switches on only on `localhost` / `127.0.0.1`, or on GitHub Pages once `PROD_URL` is set, and
even then only after the player opts in. Launch steps are in §7.

## 1. What to rank

Phase 1 is the **daily challenge**, because it is the one mode where every player plays the same thing:
`dailyMission()` derives the arena seed, lighting, three enemy waves, the boss and the forced modifiers from an
FNV hash of the local date, so two players on the same date fight the same mission.

| Board key | Ranked by | Tie-break | Notes |
|---|---|---|---|
| `daily@YYYY-MM-DD.<diff>` | fastest **win** time | less damage taken, then earlier submission | one board per date and difficulty; a player keeps only their best entry; boards older than 30 days are frozen |
| `<mission>.<diff>` | fastest win time | less damage taken | phase 2: per-mission best clear, same key as `save.best` uses locally |
| `endless.<diff>` | most waves cleared | shorter time | phase 2 |

Losses are not submitted. Optional modifiers (glass / elite / no-resupply) are recorded and shown as chips but
do not get their own board; the daily already forces its own. A later "score" ranking (rank letter × time ×
modifier multiplier) is possible but time is easier to explain and harder to argue with.

What a submission carries (and nothing else): random player id, nickname, board key, mission, difficulty, date,
time, kills, shots / hits, damage dealt / taken, armour left, rank letter, modifiers, frame + weapons (shown on
the board), the daily's seed / lighting / boss / forced modifiers (for the check in §3), game build.

## 2. Backend options for a static game

The game is static files (GitHub Pages, an Artifact, an offline APK, a WeChat mini-game), so the leaderboard
needs a small hosted API: two reads (board, my rank) and one write (submit). Volume is tiny: even 1 000 daily
players is ~5 000 writes and ~20 000 reads a day. Prices below are the published free tiers as I know them in
mid-2026; check them again before signing up.

| Option | Fit | Cost at this scale | Caveats |
|---|---|---|---|
| **Cloudflare Workers + D1** | one JS file with the validation in §3, SQL table per board, built-in rate-limit binding; CORS for Pages / Artifact | free tier (Workers 100 k requests / day, D1 5 GB, 100 k row writes / day); Workers Paid $5 / month if exceeded | `*.workers.dev` is slow or blocked from mainland China; needs a custom domain for that |
| Supabase (Postgres + REST) | table + row-level security; validation as a Postgres function or Edge Function | free tier (500 MB); free projects pause after a week idle; Pro $25 / month | anon key is public, so every rule must live in RLS / functions; also unreliable from China |
| Firebase (Firestore + Functions) | Firestore rules + a Cloud Function for validation | Spark free tier (50 k reads / 20 k writes a day) but Functions need the pay-as-you-go Blaze plan | Google services are blocked in mainland China |
| WeChat open-data domain (关系链) | `wx.setUserCloudStorage` + `wx.getFriendCloudStorage`, drawn in the open-data sub-context | free | **friends-only**, no global board; scores are drawn by a sandboxed sub-context onto a shared canvas, which the current HUD canvas would have to embed |
| WeChat 云开发 / own server | global board for the mini-game | paid plan (check current pricing); own server needs an ICP-filed HTTPS domain added to the mini-game's request whitelist | the domain must be filed (备案) before the request domain can be configured |

**Recommendation:** Cloudflare Workers + D1 for the web builds (the mock server's API is shaped to port to a
Worker one route at a time), and the WeChat open-data friend ranking for the mini-game (no server, no personal
data leaves WeChat). The APK stays offline unless the user decides to ship an "online" build with the INTERNET
permission (see §4).

## 3. Anti-cheat limits

A browser game cannot be made cheat-proof; the aim is to stop casual console edits and spam, and to make
cheated entries easy to remove.

1. **Seed replay (definition check).** The server recomputes the daily definition from the date (same FNV +
   `mulberry32` as `dailyMission()`) and rejects a submission whose seed, lighting, boss or forced modifiers do
   not match, or whose date is not today / yesterday (time zones). The mock server does this in Python; the
   two copies must stay in sync, so a change to `dailyMission()` has to bump `DAILY_ALGO` in both. A full
   *simulation* replay is not possible: the game uses `Math.random()` everywhere and runs at variable frame
   rate. Making runs replayable (seeded RNG + recorded inputs at a fixed tick) would be a large refactor and
   is the only real defence; listed as a later option.
2. **Sanity bounds** (per board, tuned from autopilot runs): time ≥ 60 s and ≤ 60 min; kills ≥ 8; hits ≤
   shots × 1.5 (chain weapons hit several targets per shot); damage dealt ≤ 3 000 per second of run time;
   damage dealt ≥ 1 500; armour left ≤ 100 %; known frame / weapon keys only.
3. **Rate limits:** at most 6 submissions per player id per 10 minutes and 60 per IP per 10 minutes (rejected tries count; IPs are stored only as a salted hash; players behind one NAT share the IP budget); board
   reads 60 per IP per minute. Nicknames 2–16 characters, control characters stripped, a small blocklist.
4. **Moderation:** entries keep the full submitted stats so outliers can be spotted; an admin delete endpoint
   (token-protected) removes an entry or bans a player id. Players can delete their own entries (§4).
5. Later: a server-issued run token at sortie (start time recorded server-side, so the claimed time can be
   checked against wall-clock), and Cloudflare Turnstile on the first submission.

## 4. Privacy

Today the game promises "no account, no network, no data collection": `docs/privacy.html` (zh / en),
`android/store/listing.md` ("完全离线：无账号……不收集任何数据") and an APK with no INTERNET permission.
A leaderboard breaks that promise for anyone who uses it, so:

- **Off by default, opt-in only**, behind Settings → Online leaderboard. Until the player switches it on the
  game makes no network request for it at all, and the random player id is not even generated.
- The settings panel says exactly what is sent (list in §1) and that the server sees the IP address for rate
  limiting. No account, no e-mail, no device id, no analytics.
- **Delete my scores** button: removes every entry for this player id from the server and forgets the id.
- The **APK keeps no INTERNET permission**; the leaderboard is not offered there. If an online APK is wanted
  later, it needs the permission, a new privacy section and an updated TapTap listing, released together.
- **WeChat**: the open-data friend board stays inside WeChat's own data rules and needs the 用户隐私保护指引
  updated only if a server is added.
- Before any public launch, `docs/privacy.html` gets a "Online leaderboard (optional)" section with a new
  effective date (the page already promises this), and the store listings are updated. **Not done here:
  waiting for the user's go-ahead**, along with picking and signing up for a backend.

## 5. Prototype (this repo)

- `leaderboard/mock_server.py`: stdlib HTTP server on `127.0.0.1:8215`, JSON file storage
  (`leaderboard/data.json`, git-ignored), CORS for the dev server, all the checks in §3.
  `python leaderboard/mock_server.py [port]` (run it in the background next to the `mech-arena-impact` dev server).
  Endpoints: `GET /v1/board?key=…&pid=…&limit=…`, `POST /v1/submit`, `POST /v1/forget`, `GET /v1/health`.
  `python leaderboard/mock_server.py --seed-demo` fills today's daily boards with a few fake rivals for demos.
- `site/leaderboard.js`: client. `lbAvailable()` is true only on localhost; `lbOn()` only after opt-in.
  Hooks called from `main.js`: settings section (`lbSettings`), result screen (`lbAfterRun`: submits a win and
  shows one line with your rank, personal best and a link to the board; the result card has no room for a list
  at 720p), title daily card badge (`lbBadge`) and briefing line (`lbTitle`), and a board popup with difficulty
  tabs. Per-mission wins are submitted to `<mission>.<diff>` boards too, so phase 2 needs only UI.
  Strings go through `T_`, English in `i18n_en.js`.
- Demo: start `mech-arena-impact` (8211) and the mock server, Settings → Online leaderboard → on, pick a
  nickname, play the daily (or `__lb.demo(170)` on the result screen to submit a fake win), then open the board
  from the daily card. Turning it off (or never turning it on) leaves zero requests to the server; checked with
  `performance.getEntriesByType('resource')`.

- `leaderboard/worker/`: the real backend, a Cloudflare Worker (`src/index.js` routes, `src/rules.js` daily
  definition + validation) on a D1 database (`migrations/0001_init.sql`: `scores` one row per board and player,
  `hits` for rate limits with salted IP hashes only, `bans`). Same API as the mock plus
  `POST /v1/admin/delete` (Bearer `ADMIN_TOKEN`; `{pid, board?, ban?}`) and a daily cron that prunes `hits`.
  Local run without an account: `cd leaderboard/worker && npm install && npm run db:local && npm run dev`
  (workerd + local SQLite on `127.0.0.1:8217`; local secrets in the git-ignored `.dev.vars`, e.g.
  `ADMIN_TOKEN=…`, `IP_SALT=…`, `IP_LIMIT=500` so test runs don't trip the IP limit).
- Tests: `node leaderboard/api_test.mjs <base> [ADMIN_TOKEN]` (27 checks: ordering, improvement, every
  rejection, rate limit, forget, CORS, admin delete + ban; passes against both the mock and the Worker) and
  `node leaderboard/daily_sync_test.mjs` (the three copies of the daily definition: `main.js`, `rules.js`,
  `mock_server.py`, agree on key lists, pick order and 400 dates).
- Verified 2026-12-08: an autopilot daily win in the game (8211) submitted through the local Worker into D1 and
  showed up on the board popup; `lbAvailable()` checked per host with `PROD_URL` empty and set (true only for
  localhost and, once set, `leigaorobot.github.io`; never the APK host, claude.ai, `file:` or WeChat).
- Findings from the local run: the per-IP limit of 20 / 10 min tripped on a single tester, so it is 60 (and
  `IP_LIMIT` is configurable) because players behind one NAT share it; the Worker's "today" is UTC while the
  game's daily uses the local date, which the ±1 day window covers; a Worker's entry module may only export
  handlers, so shared code lives in `rules.js`.

## 6. Later

- Per-mission board UI and endless boards (phase 2; same API, new keys).
- Replayable runs (seeded RNG + input log) for real verification and ghost replays.
- WeChat friend ranking through the open-data context.
- **Multiplayer** (co-op or versus) is out of scope: it needs a real-time relay (WebSocket / WebRTC, e.g.
  Cloudflare Durable Objects), deterministic or server-authoritative simulation and lag compensation, which
  the current single-player loop was not built for. A leaderboard and ghost replays are the cheaper first step.

## 7. Launch checklist (needs the account owner)

1. **Create a Cloudflare account** (free plan is enough) at dash.cloudflare.com. The owner does this and keeps
   the password and 2FA; nothing here needs card details.
2. `cd D:\AI\mech_arena\leaderboard\worker`, then `npx wrangler login` (opens the browser for OAuth; the owner
   approves it).
3. `npx wrangler d1 create ivlb` and paste the printed `database_id` into `wrangler.toml`.
4. `npm run db:remote` (creates the tables), then `npx wrangler secret put IP_SALT` and
   `npx wrangler secret put ADMIN_TOKEN` (random strings; keep ADMIN_TOKEN somewhere safe).
5. `npm run deploy` → `https://iron-vanguard-lb.<account>.workers.dev`. Run
   `node ../api_test.mjs https://iron-vanguard-lb.<account>.workers.dev <ADMIN_TOKEN>` against it, then
   delete the test rows (the test forgets its own players; banned test ids stay in `bans`).
6. **Same release:** set `PROD_URL` in `site/leaderboard.js`, apply `leaderboard/privacy_section.md` to
   `docs/privacy.html` with a new effective date, `build_dist.py` → `docs/`, commit, push.
7. Optional: a custom domain (needed for reliable access from mainland China, where `*.workers.dev` is often
   blocked) and a free WAF rate-limit rule on `/v1/*`.

Cost: Workers free plan (100 k requests / day) and D1 free tier (5 GB, 5 M rows read and 100 k rows written per
day). Each submit writes ~4 rows (two rate-limit rows, the rename update, the score), so the free tier covers
~25 k submissions a day. If it is ever exceeded, Workers Paid is $5 / month; the free plan just starts
returning errors, it does not bill.
