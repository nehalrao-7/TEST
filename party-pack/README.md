# 🎉 Party Pack — self-running party games

**Fast setup** — Create a room on a phone. On a TV browser or a laptop connected to the TV, open /tv and enter the four-character room code. Confirm the TV number on the host phone. Leave the TV on the public display and play on the phone. Start once everyone has joined, even if someone missed Ready.

Before trivia, each person can vote on host-enabled topics. More than half of human voters must pick a pack. With no votes the host choices stand. A split vote or an exhausted pool triggers a visual break. The host browser caches the last 60 stock question IDs for new rooms. Personal prompts are used once per show. Rematches keep the room's stock history.

See [the host guide](START%20HERE.txt) for a same-Wi-Fi playtest. With a source checkout run `npm ci` first. The packaged kit already includes the dependencies.

- **[The Crown](https://party-pack-alpha.vercel.app/play?show=crown)** pairs room polls and voluntary clues with an eight-question quiz, three secret deals and a memory wager. Each correct early answer earns a coin, up to six. Shield costs three. Each unspent coin returns 20 points after the third deal. The finale offers +150 or −100 on each optional wager.
- Rematches use accuracy, topic votes and seen questions in this room. Explicit host levels override adaptation. Players can save topic picks and likes locally and clear them in the next Crown profile. The quiz uses existing packs. The last question can recall a deal. No external AI service is required.
- **The Live Show** opens with optional personal clues, then Hive Mind, Who Said That?, Spot It, Quick Quiz, Green Light and Photo Finish. If nobody submits a unique clue, the show skips that round.
- **[Culture Mix](https://party-pack-alpha.vercel.app/play?show=culture)** starts with four votes and offers ten topics for the room to choose from, from night markets to viral hits. [Research and hosting notes](CULTURE.md).
- **GTA Throwback** mixes local landmarks, Canadian pop culture and internet nostalgia with a live debate.
- **Friends Night** is about the people in the room. Try Shuffle the three clues under Personal questions.
- **All Ages** skips typing and mixes visual games, voting, memory and Time Warp.
- **Quick Chaos** skips the profile and goes straight to three mini games.
- **The Marathon** uses the original five games. Customize any lineup in the lobby.
- Guests use nicknames. Optional email enables PIN recovery. Hosts can start a rematch in the same room. The scorecard only contains your own result.
- Run `node --test test/*.test.js` for the isolated room tests.

## Games

| Game | What happens | Needs the question packs? |
|---|---|---|
| 🏁 Photo Finish | Three challenges with a sprint title and +100 per correct answer when 400 or more points behind | no |
| ⏳ Time Warp | Choose which event came first, then see both years | no |
| 📣 Sell It! | Pitch one of two choices for 15 seconds, then vote | no |
| ⏪ Room Rewind | Recall the winning answers and ties from the room’s earlier votes | no |
| 🎙️ Who Said That? | Match voluntary clues to players | no |
| 🎬 Guess the Movie | Name the film from emoji clues | yes |
| ⚡ Quick Quiz | Ten questions, faster answers score more | yes |
| 🧠 Category Clash | Take turns picking clues from a board | yes |
| 💰 Money Ladder | Prizes climb with every question | yes |
| 💃 Dance-Off | Dance to a mystery song, the room rates it | no |
| 👀 Spot It | Find the odd one out in a grid of look-alikes | no |
| 🐝 Hive Mind | "This or that" with no right answer — match the majority | no |
| 🚦 Green Light | Tap the instant the light turns green | no |
| 💡 Memory Flash | Memorise a row of pictures, then answer from memory | no |
| 🔢 Number Crunch | Speedy sums against the clock | no |

The last five are **mini games**: short, generated fresh every time (`server/minis.js`), and free of
language or local knowledge, so they work for any crowd. Use Customize games to reorder or replace rounds.

Trivia questions come from a tagged bank (`server/bank.js`, `server/packs/`) picked to
suit the room's interests, plus a few about the guests themselves from their profile answers.

## Theme packs

A room has one look, shared by every phone and the TV. The host picks it in the lobby under **Theme**.

- **Auto** (the default) follows the season where the host is: Blossom (spring), Sunshine (summer),
  Harvest (autumn), Frost (winter). The host's time zone tells us the hemisphere.
- **Festival packs** are there to pick any time, and are listed first while they are in season:
  New Year, Lunar New Year, Spooky Night, Festival of Lights, Winter Holidays.
- **Midnight** is the all-year classic.

Each pack is a set of colours plus its own drifting weather (petals, leaves, snow, lanterns…) and
confetti colours. To add one: add an entry to `server/themes.js`, a `[data-pack="id"]` block of
tokens in `public/css/ui.css`, and a line in `AMBIENT` in `public/js/common.js`.

## Live dashboard

`/admin` shows who is playing right now (rooms, players connected, what game they're on) and past
parties (when, how many players, which games and theme, finished or left early), plus parties per
day, most-played games and themes. It auto-refreshes every few seconds.

- Switched on by setting `ADMIN_KEY` (10+ characters). Without it `/admin` says it is off and the API returns 404.
- Summaries include pack IDs and counts of stock cards shown and repeated. No names, emails or answers are included.
- The Cloudflare directory stores the latest 500 anonymous party summaries.

## Hosted rooms
Deploy the Worker from `worker/` with its SQLite Durable Object migration.
Set the same random 32-byte hex secret as ROOM_KEY in Worker secrets and Vercel production.
Use a different ROOM_PREVIEW_KEY on Cloudflare and Vercel previews to isolate test rooms.
Use the Worker origin in `server/cloud.js`. Vercel handles the game rules and player authentication.
Each room has a private Durable Object with a 12-hour inactivity expiry. Signed WebSockets
carry version numbers. Phones poll when WebSockets are unavailable. The directory keeps
the room index, rate limits, anonymous summaries and question history for players using email.
The SQL migrations are legacy files and are no longer needed.

## Run locally
```bash
npm install
npm start                 # http://localhost:3000
GAME_SPEED=8 npm start    # every clock 8× faster, for testing
```

## Settings (environment)
| Variable | Purpose |
|---|---|
| `PHONE_PEPPER` | Secret mixed into email fingerprints |
| `RESEND_API_KEY`, `MAIL_FROM` | Optional: email rejoin codes via Resend |
| `ADMIN_KEY` | Turns on the live dashboard at `/admin`. 10+ characters; leave unset to keep it off |
| `GAME_SPEED` | Test only. Never set in production |

## Files
`server/core.js` requests, rooms, actions, views · `server/director.js` the game list and automatic flow ·
`server/games.js` game engines · `server/minis.js` mini-game generators · `server/themes.js` theme packs ·
`server/bank.js` question bank · `public/css/ui.css` design tokens and packs · `public/js/play.js` the phone app ·
`public/js/tv.js` the optional TV.
