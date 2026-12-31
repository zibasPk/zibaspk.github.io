# zibasPk

An Astro static site with an optional Phaser village on the homepage. GitHub Pages serves the build from `dist/`.

## Local development

Use Node.js 24 and run `npm ci`, then `npm run dev`. On Windows PowerShell, use `npm.cmd` if script execution is disabled.

- `npm run check` checks Astro and TypeScript.
- `npm run build` generates static HTML.
- `npm run preview` serves the production build.
- `npm test` runs the browser smoke test after a build. It uses installed Microsoft Edge by default. Set the BROWSER environment variable to chrome to use Chrome.

## Editing the site

- Write posts in `src/content/blog/` as Markdown with a title and ISO date in the frontmatter. Optional categories are a list. A post named `example.md` appears at `/blog/example/`. Use a permalink with leading and trailing slashes to override the URL.
- Put images in `public/assets/images/` and link to them with `/assets/images/filename.png`.
- Edit `src/pages/curriculum.md` and `src/pages/about.md` directly.
- For another destination, add a page under `src/pages/` and an entry in `src/site.ts`. Choose a horizontal position from 0 to 1 and reuse the bookshop or observatory. Check spacing on phones when adding buildings.

## Replacing the demo

The shared navigation and article styles live in `src/layouts/Layout.astro`. The homepage in `src/pages/index.astro` contains the game container, links and controls. The scene and input live in `src/game/play.ts`, and the procedural pixel art lives in `src/game/art.ts`. Replace the homepage and its game import to remove the demo. Other pages work independently.
