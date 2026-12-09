# Nehal Rao, portfolio

A walk through the rooms Nehal has worked in. The rooms stand in a line, one behind the other: every room's way out is a door in its far wall, and the next room is visible through it. Walls, floors and ceilings are solid, lit 3D surfaces; everything inside the room is made of dense points that build themselves as you walk in. Scrolling (or swiping, the arrow keys, the Next room button, or the label on the door) moves you forward. Each room holds you long enough to read before you head for the door; the words arrive slowly, sit in a different place in every room (on phones too), and leave gently.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page structure and all copy |
| `css/studio.css` | Type, where the words sit in each room, the slow reveal, the walk controls |
| `js/rooms.js` | Every room, built from boxes, cylinders and spheres. Objects bake into coloured, lit points; walls, floor and ceiling bake into lit textures with soft shadows |
| `js/world.js` | Three.js world: lines the rooms up door to door, turns scroll into a calm walk (linger, then walk to the far door), builds each room as you arrive. Door positions per room live in `DOORS` |
| `js/story.js` | Scroll, swipe, keys and buttons; timing of the word-by-word reveal; guide, clock, copy-email |

No build step. Serve the folder (`python3 -m http.server`) and open `index.html`. Rooms are baked in a Web Worker (`js/bake-worker.js`), a couple of rooms ahead of you: about 480,000 points per room on desktop and 160,000 on phones. Add `?n=300000` to the URL to change the count.

## The journey

| # | Room | Work | Headline |
| --- | --- | --- | --- |
| 00 | Design studio | Readme | This is not a résumé. |
| 01 | 3D print lab | Solus Robots | Ideas are cheap. Iterations aren't. |
| 02 | Factory floor | Domio Sports | A prototype works once. A product works every time. |
| 03 | Bakery line | Weston Foods | Nobody writes songs about conveyors. |
| 04 | Distribution centre | Loblaw | Opinions are loud. Stopwatches are honest. |
| 05 | Print shop | Icy Studios | Don't wait for stock. Print it. |
| 06 | Restaurant | National pizza chain | People say one thing. Then they order another. |
| 07 | Stage | Live and brand work | Live gets one take. |
| 08 | Studio after hours | Contact | Every room, the same story. / Your room is next. |

The copy is written as one simple story in four parts (making things, fixing things, reading people, the next room): short lines, a turn in every room, one number per room.

## Writing rules

- No em dashes. Never "forager". BOLO is "Creative Advisor".
- Nothing goes on the site that is not in the master CV first.
- Client figures for the pizza chain (store count, budgets, sales totals) stay off.

## To do

- Add `assets/Nehal-Rao-Resume.pdf` (the link is live, the file is missing).
