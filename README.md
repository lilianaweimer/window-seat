# Window Seat

A pocket arcade that keeps working with no connection. Open the page once while online and every game is saved to your device, so it plays on a plane. It can also be added to a phone's home screen.

Live at https://lilianaweimer.github.io/window-seat/

## How it fits together

- `index.html` is the launcher. It draws one tile per entry in `games.json`.
- `games.json` is the single list of games. It drives both the launcher and what gets saved for offline play.
- `sw.js` is the service worker. It saves the launcher, the shared fonts, and every game in `games.json`, then serves the saved copies first. Each time the launcher is opened online it fetches fresh copies, so updates and new games arrive without any version bump.
- `games/<slug>/index.html` is one game. Each game is self-contained and makes no network requests.
- `fonts/` holds Chakra Petch and Rubik (SIL Open Font License) for any page that wants them.

## Adding a game

1. Add a folder `games/<slug>/` with an `index.html`. Include a link back to `../../`, and prefix any `localStorage` keys with the slug.
2. Add one entry to `games.json`:

   ```json
   { "slug": "my-game", "title": "My Game", "blurb": "One line about it.", "icon": "icon.svg", "files": ["icon.svg"] }
   ```

   `icon` is optional (the launcher draws a lettered tile without it). `files` lists anything in the folder besides `index.html` that should be saved for offline play.

## Games

- **Cloudbreak** (`games/cloudbreak/`): aim a volley of balls at descending numbered blocks. Click or tap to shoot, or drag to aim first. Green plus rings add a ball. The game ends when a block reaches the ground.
- **Skytiles** (`games/skytiles/`): clear a stack of sky tiles by matching free pairs. A tile is free when nothing is on top of it and its left or right side is open. Six layouts, with hint, undo and shuffle, and every deal can be cleared.
- **Stratus** (`games/stratus/`): steer falling cloud tiles into full layers to clear them. Arrow keys or drag to move, tap or Up to turn, Space or a downward flick to drop. The game ends when the stack reaches the top.
- **Jetstream** (`games/jetstream/`): a match-3 swap game with sky pieces. Line up three or more, chain cascades, and build Tailwind, Thunderclap and Aurora specials. Has a 20-move levels mode and a relaxed mode.
- **Headwind** (`games/headwind/`): tower defense. Build weather stations along the flight path to break up storm fronts before they reach the runway. Five maps, four stations with upgrades, and speed controls.
- **Tailwind** (`games/trivia/`): 500 multiple-choice trivia questions in 10 categories. Play a 10 question Short Hop or a Long Haul that lasts until 3 misses. Fast answers and streaks score more.
- **Contrail** (`games/snake/`): steer a paper plane to the beacons with swipes or arrow keys. Each beacon lengthens your contrail and speeds you up. The flight ends if you cross your trail or leave the sky.
- **Holding Pattern** (`games/sudoku/`): sudoku with puzzles generated on the device, each with one solution, in four difficulties. Tap a square, then a number. Has pencil marks, mistake checking, undo and hints.

## Running it locally

There is no build step. Serve the folder with any static server, for example `python3 -m http.server`, and open it. Offline saving needs `http://localhost` or HTTPS; it does not work from a `file://` path.
