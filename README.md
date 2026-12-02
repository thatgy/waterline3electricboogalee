# waterline

## Run locally

Extract the archive. Open a terminal in `waterline-main` and run `py -m http.server 8000` on Windows or `python3 -m http.server 8000` on macOS or Linux. Open [localhost:8000](http://localhost:8000/) and click the game canvas. The archive includes KAPLAY 3001.0.19 and all the game assets.

## Controls

Controller directions refer to the physical button positions. South is A on Xbox and B on Nintendo. East is B on Xbox and A on Nintendo.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad |
| Inventory | E or I | Start |
| Dig in the desert | Q | West |
| Install or repair a pipe | P | East |
| Collect well water or deliver it in town | V | South |
| Rest in or near camp | N | North |
| Toggle the desert grid | G | Select |
| Enter a pipe's arena | F | RT |
| Pick a defense in camp or arena | Z / X | LB / RB |
| Craft at the workbench | Enter, T, or 1–6 | South or LT |
| Pick an arena defense directly | 1–6 | LB / RB to cycle |
| Deploy the selected defense | F or Enter | RT or South |
| Attack nearby guards | Space | West |
| Exit the arena or guard tower | Esc | East |

Walk into towns, camps, and guard towers. In camp, walk onto the workbench to open crafting. The town night market opens with **M / RB** after dark. Use **B / S** or **LB** to change between buying and selling, **Up / Down** or the D-pad to select a row, and **Enter / South** to trade. The number keys and mouse also work. **Esc / East** closes the market. At a guard tower, **B / South** pays an informant and **Q / West** steals supplies. Each tower action is available once per day.

## Pipe defense

A pipe costs one scrap. At suspicion 60 or higher, you can enter the arena from an installed pipe. An active raid also opens its arena. Use **F / RT** on the pipe, near a threatened pipe marker, or inside the town whose pipe you want to defend.

After two consecutive dawns at high suspicion, guards within four tiles can raid a randomly selected exposed pipe. The chance rises with suspicion. They first pursue your last desert position for 12 seconds, then travel to the pipe and give you 25 seconds to prepare. At most two patrols can be active.

Craft devices in camp, then place them at your feet in the arena. Each pipe holds up to 24 devices. Leave room around the pipe and between your defenses.

| Slot | Defense | Effect |
| --- | --- | --- |
| 1 | Trap A | Single-use area hit |
| 2 | Trap B | Damage area that lasts up to five seconds |
| 3 | Trap C | Single-use hit that slows guards |
| 4 | Turret A | Single-target shots |
| 5 | Turret B | Burst against up to four targets |
| 6 | Turret C | Rapid single-target shots |

The battle continues when you leave the arena. Unspent traps and working turrets stay with that pipe. If guards destroy the pipe, its defenses are lost and connected water routes are recalculated. Install a replacement for one scrap.

Wells refill every five seconds and pump into connected towns. Towns begin with 50 L and consume 10 L at dawn. Restore a shortage town to at least 10 L by carrying water there or connecting it to a well.

◕ ◞ ◕ This project was made by jignacio1299 using https://netnet.studio
