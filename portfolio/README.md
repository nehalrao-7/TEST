# Nehal Rao, portfolio

A scroll walk through the rooms Nehal has worked in. Each room is a dense 3D point cloud (like a laser scan) built by hand in code. As you scroll, the points tear loose and rebuild into the next room.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page structure and all copy |
| `css/studio.css` | Type, layout, scrim, grain |
| `js/rooms.js` | Every room, built from boxes, cylinders and spheres, then baked into coloured, lit points |
| `js/scan.js` | Three.js renderer: one cloud of points that morphs between rooms, camera, fog, pointer push |
| `js/story.js` | Maps scroll position to rooms, the guide, copy reveal, clock, copy-email |

No build step. Serve the folder (`python3 -m http.server`) and open `index.html`. Rooms are baked in a Web Worker (`js/bake-worker.js`), about 650,000 points on desktop and 220,000 on phones. Add `?n=300000` to the URL to change the count.

## The journey

| # | Room | Work | Headline |
| --- | --- | --- | --- |
| 00 | Design studio | Readme | This is not a résumé. |
| 01 | 3D print lab | Solus Robots | Ideas are cheap. Iterations aren't. |
| 02 | Factory floor | Domio Sports | It isn't designed until it can be built. |
| 03 | Bakery line | Weston Foods | Waste is a design problem. |
| 04 | Distribution centre | Loblaw | Measure the work before you change it. |
| 05 | Print shop | Icy Studios | Make it when it sells. Not before. |
| 06 | Restaurant | National pizza chain | The best trend report is the sales report. |
| 07 | Stage | Live and brand work | Live gets one take. |
| 08 | Studio after hours | Contact | Notice it. Measure it. Make it real. / The door's open. |

The copy is written as one simple story in four parts (making things, fixing things, reading people, the next room): short lines, a turn in every room, one number per room.

## Writing rules

- No em dashes. Never "forager". BOLO is "Creative Advisor".
- Nothing goes on the site that is not in the master CV first.
- Client figures for the pizza chain (store count, budgets, sales totals) stay off.

## To do

- Add `assets/Nehal-Rao-Resume.pdf` (the link is live, the file is missing).
