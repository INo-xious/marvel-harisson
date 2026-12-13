# Willow Brook

[Explore the village](https://marvelharisson.com/) · [Projects](https://marvelharisson.com/#projects) · [Résumé](https://marvelharisson.com/#resume) · [Contact](https://marvelharisson.com/#contact)

Marvel Harisson’s interactive portfolio, built with TypeScript, Three.js and Vite.

![Lantern Bridge, the greenhouse and the observatory](public/lantern-bridge.jpg)

Scroll or swipe once to move to the next landmark. Choose **Explore freely** to walk, drag to look around and click the ground to move. In a building, turn toward the open door and tap the path outside or hold **W**. **M** opens the [map](https://marvelharisson.com/guide/atlas.svg), **J** opens the journal and **H** opens settings.

Try the [cottage easel](https://marvelharisson.com/?place=cottage&play=paint), visit the [greenhouse](https://marvelharisson.com/?place=library&play=garden&view=close) or start at the [post office door](https://marvelharisson.com/?place=post&view=door). Discoveries and drawings stay in the current browser. The text editions in [English](https://marvelharisson.com/folio/index.html) and [Japanese](https://marvelharisson.com/folio/ja.html) work without JavaScript.

## Development

Use Node.js 24 and pnpm 11.8.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local village](http://127.0.0.1:4173/). To check the production build, stop the development server and run:

```sh
pnpm build
pnpm test
pnpm preview
```

With the preview running, use `pnpm test:browser` in a second terminal. The tests use Playwright and the installed Google Chrome browser to exercise the tour, doors, painting and interactive reader. They save results under `.cache/`.

## Project files

- [src/world](src/world) contains the landscape, cameras, lighting, characters and animated models. The building exports are in [public/houses](public/houses).
- [src/play](src/play) handles activities and saved progress. [src/ui](src/ui) contains the village controls and navigation.
- [src/folio](src/folio) contains the English and Japanese chapters. The build regenerates the text editions and checks that the model list matches the exports.
- [src/chess](src/chess) runs the board and two-player game in the browser. For local play on an Apple silicon Mac, `WILLOW_CHESS_ENGINE` can point to the matching Marvelous executable. The native engine is optional and stays outside the web build.

Vercel serves `dist/` at the domain root. [vercel.json](vercel.json) maps the earlier portfolio links to the corresponding village chapters. The previous website is preserved on [pre-willow-brook](https://github.com/INo-xious/marvel-harisson/tree/pre-willow-brook).
