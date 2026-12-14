# Chess in the Garden Library

Open [the table](https://marvelharisson.com/#chess) or step into the Garden Library and choose **Play chess**. Marvel Harisson’s own engine, Marvelous 1.0, plays the other side.

## At the board

Choose a piece and a marked square, or drag between them. Arrow keys move the cursor. Enter selects a piece or plays a move. Move the king two squares to castle. Pawns on the last rank have all four promotion choices.

**Game options** lets you choose a color, set the search time, play against a friend on the same device or turn the board. **Take back** rewinds the human move and any reply. In a two-player game it rewinds one move. Space or Escape closes the current menu, returns to your game or leaves the table.

| At the table | How it works |
| --- | --- |
| Today’s puzzle | Set up the position printed in *The Brook Gazette*. Find mate in one or two. A hint selects the piece to move. Solving your first edition puts a brass knight in the village satchel. |
| Scorebook | Save the current game, find earlier games, choose a move to study it, or replay from the opening. Finished games and games replaced by starting over are saved automatically. |
| Study this position | Compare up to three moves from Marvelous. A translucent piece and dotted path show the selected move. A positive evaluation favors White. A negative one favors Black. M marks a forced mate. |
| Try a move | Move either side yourself, or use **Try** and the next arrow to follow up to six half-moves of the selected line. **Play from here** asks before replacing the active game and saves the previous one in the scorebook. |
| Watch Marvelous play | The engine plays both sides. When ideas are visible, the board traces the engine’s last different choice at a shallower depth, if there was one, then its final choice. Hide ideas, pause, step forward one move, save or replay the game. Reduced motion starts with ideas hidden. |

The puzzles, exhibition and study board run separately from the active game. **Back to game** restores the original position.

## The physical set

The host sets the camera and passes the room’s Three.js scene, camera, original `ChessBoard` mesh and painter to `mountChess`. The playable group temporarily takes the mesh’s place in the library. It uses the same yaw and tabletop dimensions, with eight 118 mm squares across each rank. Its carved pieces, brass stamps and inlays are built from editable geometry in `src/chess/art.ts`. The army uses twelve instanced batches. The library’s paper texture, daylight and postprocessing also shade the set.

The camera projects the accessible HTML grid onto the board. A ray picks raised pieces. A knight clears the intervening row, castling moves both pieces and captures travel to the edge of the wooden table. Reduced motion places the pieces immediately. The original mesh returns and the generated geometries, materials, animation frame and listeners are released when the visitor leaves.

## Marvelous in the browser

`public/chess` contains [Marvelous 1.0](https://github.com/INo-xious/marvelous-playstyle-engine/tree/5097cc20c6f2b68bbeb05b91fa16a69608bdecbe) compiled from C++20 for WebAssembly. Keep the [engine license](../public/chess/Marvelous-LICENSE.txt) and [runtime notices](../public/chess/Runtime-LICENSE.txt) with the binaries. No chess server or account is needed.

The first engine reply, analysis request or exhibition starts a dedicated worker. Opening the table, playing another person, replaying a game and doing the puzzle need no network weights. The worker fetches assets from the same website. Positions and moves stay on the visitor’s device. Closing the table releases the worker. An idle worker is released after two minutes.

| Asset | Purpose |
| --- | --- |
| `marvelous-simd.wasm` | SIMD engine, 242,659 bytes before HTTP compression. |
| `marvelous.wasm` | Portable alternative, 238,121 bytes. Downloaded only if the SIMD module cannot load. |
| `marvelous-60c67769.bin` | The original 25,200,704-byte NNUE, packed losslessly into 9,928,183 bytes. Serve this file as binary data. Its gzip layer belongs to the decoder. |

The worker decodes signed differences between king buckets straight into the engine’s memory. It uses a 3 MiB running sum during decoding. The engine uses one search thread, 64 MiB of WebAssembly linear memory and an 8 MiB transposition table within that memory. The build precomputes the 128 deterministic sliding-piece multipliers with Marvelous’ own code. Runtime imports handle time and the engine’s search report. There is no shared memory, native process or command shell in this path.

| Setting | Maximum depth in half-moves | Search budget |
| --- | ---: | ---: |
| Quick | 2 | 100 ms |
| Steady | 6 | 240 ms |
| Deep | 14 | 680 ms |
| Study, up to three lines | 13 | 480 ms |

The browser passes legal moves from the opening, with a limit of 1,024 half-moves. Marvelous rebuilds the position. The UI checks every reply and preview with chess.js. Leaving, undoing, losing focus or opening a menu cancels a pending search. A failed download or invalid reply leaves the game playable by two people. **Load Marvelous in this browser** retries a failed load with a fresh request.

## Saves and puzzles

- `willow.brook.chess.1` retains the existing local format for moves, color, search level and orientation.
- `willow.brook.chess.pages.1` holds up to 16 saved games. Each game must replay legally before it opens.
- `willow.brook.chess.gazette.1` records the last solved local calendar day. The 366 original positions rotate daily. Marvelous generated the games and checked each puzzle for a unique first move. There are 244 one-move and 122 two-move problems.
- Storage-denied visits keep these records in memory until the document closes.

## Rebuilding the checked-in assets

A normal website build needs only the checked-in files. To reproduce the engine, use the linked Marvelous checkout at commit `5097cc20c6f2b68bbeb05b91fa16a69608bdecbe`, a host C++20 compiler, Node 24 and an active Emscripten 7.0.5 SDK. Run from the website root.

```sh
node tools/chess-web/build.mjs /path/to/marvelous-playstyle-engine
node tools/chess-web/gazette.mjs
node tests/chess/engine.mjs
```

The builder verifies the source digest and the trained-network SHA-256 `60c677693dcec0b8e93246a58fe11edf7fafdf126bd50709967ebbcd9af29f36`. It adapts a temporary copy under `.cache/chess-lab/build` for a single worker and leaves the original checkout untouched. If the emitted WASM hashes change, update the query stamps in `src/chess/engine.worker.ts`. The puzzle generator uses this verified working copy and chess.js checks the resulting checkmates.

## Checking a build

Run `pnpm test` to check the two engine binaries against fixed-depth searches from native Marvelous. This also checks the network and all daily puzzles. After `pnpm build`, use `pnpm test:chess` to play through the public app in Chrome. The test serves the production files at an isolated HTTPS origin.

On an Apple silicon Mac, developers can optionally set `WILLOW_CHESS_ENGINE` to the matching native executable. The loopback-only preview verifies the file before using it. Vercel serves the browser engine.

The board uses [chess.js](../public/notices/chess.js-LICENSE.txt) to check move legality and game outcomes.
