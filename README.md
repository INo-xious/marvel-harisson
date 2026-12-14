# Willow Brook

[Explore the village](https://marvelharisson.com/) · [Projects](https://marvelharisson.com/#projects) · [Résumé](https://marvelharisson.com/#resume) · [Contact](https://marvelharisson.com/#contact)

Marvel Harisson’s interactive portfolio, built with TypeScript, Three.js and Vite.

![Lantern Bridge, the greenhouse and the observatory](public/lantern-bridge.jpg)

Scroll or swipe once to move to the next landmark. Choose **Explore freely** to walk. On a phone, move with the left joystick and drag on the right to look. On desktop, walk with **W A S D** and drag to look. Press **V** for mouse lock and a crosshair. Click or press Enter to use the object in front of you. Space stands you up from a seat or takes you back one step during an activity. Underwater, hold Space to swim up. Escape releases the pointer.

[Play Marvelous](https://marvelharisson.com/#chess) at the library table, [wake the clockwork wren with the robot arm](https://marvelharisson.com/#workbench) or [paint the sail](https://marvelharisson.com/?place=cottage&play=paint) and take the helm at the bridge. Deliver a letter under the arch for a river postmark. The cottage also has a piano upstairs. Look for the ladder between the bookshelves. The bed lets you choose the weather and the time you wake up.

- Catch three fireflies at the workbench and the wren brings you goggles. At the underground lake, tap the goggles or press **G** to see the glassfins through the reflections. The same rod and catch controls work on every shore.
- **M** opens the [map](https://marvelharisson.com/guide/atlas.svg). The [route diagram](https://marvelharisson.com/guide/flow.svg) also links straight to the activities. **J** opens the journal. **H** changes the time, weather, motion, graphics and sound.
- **Find the workshop** or **Find the library** shows the way on foot. The map lets you skip the walk.
- Open **Projects** to read where you are. Hover over a title, use the arrow keys, or swipe the small atlas on the desk to turn its pages. Select a title to read it. Back turns the paper in reverse. In the journal you can also use the arrow keys.
- **R** lists nearby objects indoors. To leave, walk through the doorway or tap the wood or path you see beyond it.
- **I** opens the satchel. **B** lights the hand lantern. Take Moth’s seeds to the window pots inside the library or plant them outside.

Take the stepping stones past the Post Office, listen for the rain chime upstream from Riverside Walk or wake the guardian at the forest shrine. The tree staircase leads to a camera above the rooftops. Inside Mooncap Hollow, fish by the stone bowl and settle into the hot spring.

The [visitor guide](docs/LIVING.md) includes controls and optional hints. Discoveries, drawings, recordings and games stay in this browser. The text editions in [English](https://marvelharisson.com/folio/index.html) and [Japanese](https://marvelharisson.com/folio/ja.html) work without JavaScript.

## Inside the project book

The [five selected projects](https://marvelharisson.com/#projects) each have a paper model. Pick a drawing in the article to follow a move or a process. For example, on the [chess page](https://marvelharisson.com/#projects/marveious-style-engine), choose **Check** and **Capture** to play through the knight fork. The [English](https://marvelharisson.com/folio/index.html#projects) and [Japanese](https://marvelharisson.com/folio/ja.html#projects) reading editions show every drawing in order.

Edit [the ink drawings](tools/folio-art.mjs) and run `node tools/folio-art.mjs` to regenerate the SVG files. [Captions and shelf order](src/folio/drawings.ts) are independent of the [folding models](src/world/book-objects.ts).

## Development

Use Node.js 24 and pnpm 11.8.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local village](http://127.0.0.1:4173/). Stop the development server before running the production preview.

```sh
pnpm build
pnpm test
pnpm preview
```

With the preview running, use a second terminal for the browser checks. These use Playwright and the installed Chrome browser. Set `WILLOW_URL` to use another local port. Results go under `.cache/`.

| Command | Coverage |
| --- | --- |
| `pnpm test:browser` | Tour, doorways, painting and interactive reader |
| `pnpm test:world` | Loading and direct links, walks, mouse lock, touch controls, nightfall, page turns, the nursery, Moth, weather, boats, the falls, Mooncap Hollow, the submerged garden, the koi scene, stairs, camera, piano and robot arm |
| `pnpm test:chess` | A simulated HTTPS origin serving the built `dist/`, including engine replies and download recovery |

## Project files

- The [loading screen](src/ui/loading.ts) uses two perspectives of the live bridge. Run `node tools/lantern-dusk.mjs` against a running local production preview to photograph the village again. The moth and progress line are [separate elements](src/ui/loading.css).
- [src/world](src/world) contains the landscape, cameras, lighting, animals and animated models. The building exports live in [public/houses](public/houses).
- [src/living](src/living) and [src/rooms](src/rooms) handle movement indoors, weather, sailing, inventory and [interactive furniture](docs/FURNISHINGS.md). After changing a house mesh, use `node tools/walk-floors.mjs` to rebuild the walkable floor data.
- [src/hollow](src/hollow) builds the separate crystal cavern on entry. The flooded garden shares its renderer and prepares in small batches while you touch noses with the keeper. The two transformation shots frame a first-person swim. The visitor guide includes [optional puzzle hints](docs/LIVING.md#a-few-places-to-start).
- [src/play](src/play) handles activities and saved progress, including [Moth, the painted sail and the mill arm](docs/COMPANIONS.md). [src/ui](src/ui) contains the village controls and navigation.
- [src/folio](src/folio) contains the English and Japanese chapters. The build regenerates the text editions and checks the model exports.
- [src/chess](src/chess) runs the 3D board. [Marvelous 1.0](docs/CHESS.md) runs in a dedicated browser worker. The first search fetches about 10 MB. The [engine license](public/chess/Marvelous-LICENSE.txt) and [runtime notices](public/chess/Runtime-LICENSE.txt) accompany the browser assets.

Vercel serves `dist/` at the domain root. [vercel.json](vercel.json) maps earlier portfolio links to the corresponding village chapters. The previous website is preserved on [pre-willow-brook](https://github.com/INo-xious/marvel-harisson/tree/pre-willow-brook).
