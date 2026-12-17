# NANOCORE — Obsidian Edition

NANOCORE is a browser-based educational NMOS laboratory designed for a live scientific demonstration. Explore how bias, gate length and oxide thickness affect square-law drain current and the WKB estimate of oxide-barrier transmission. Dimensions are exaggerated and material colours are illustrative.

[Open the live NANOCORE lab](https://harishsuresh9551-stack.github.io/nanocore-obsidian/)

![Overview on a 1366 × 768 desktop](screenshots/desktop.png)

[Mobile screenshot](screenshots/mobile.png) · [Presentation script](DEMO.md) · [Test record](TESTING.md)

## Laboratory

- Interactive transistor with orbit, pan, zoom, selectable components, cross-section, exploded, X-ray, electron flow and schematic microscope modes
- Oxide field and WKB workspaces, interactive DC bias and parasitic circuits, transfer and output curves, pinned operating points and geometry comparison
- Local experiment notebook with notes, time-stamped sampling, restoration, timeline playback and JSON or CSV export
- Parameter sweeps, six guided experiments, beginner and advanced lessons, the original two-chapter film and printable research reports
- Manual and automatic conference presentation modes with keyboard navigation

## Local development

Use Node.js 24, then run these commands from the project directory.

```sh
npm ci
npm start
npm test
npm run test:browser
```

Open http://127.0.0.1:4173/ in Chrome or Edge. The browser test defaults to installed Edge. Set `NANOCORE_BROWSER=chrome` to test Chrome. The static app itself has no runtime dependencies and uses relative paths.

## Scientific model

The fixed inputs are a 100 nm channel width, 0.02 m²/(V·s) mobility, 0.45 V threshold and relative oxide permittivity of 3.9. Let `v = max(0, VGS − VT)`, `x = min(VDS, v)` and `β = μ εox W / (tox L)`. The model gives drain current in amperes as `ID = β x (v − x/2)`. The interface generally displays µA.

The source-end WKB model integrates a linear oxide potential with source-side barrier height 3.1 eV and effective mass 0.5 electron masses. It reports incident-carrier transmission probability. Estimated oxide field uses local overdrive divided by oxide thickness. The original unit conversions, geometry presets, and derived quantities are preserved.

The model omits effects such as channel-length modulation, subthreshold transport, mobility variation, temperature effects, and velocity saturation. The 90, 45 and 14 nm presets are simplified geometries. NANOCORE has no industrial TCAD or experimental validation. The project is intended for demonstration and education and makes no representation of IEEE endorsement or programme acceptance.

## Architecture

- `model.js` contains the independent numerical engine.
- `legacy.js` preserves and adapts the original Canvas cutaway, circuits and I–V charts.
- `film.js` preserves and adapts the original WebGL 2 film and instanced device renderer. The device laboratory uses Canvas when WebGL is unavailable.
- `obsidian.js`, `research.js` and `education.js` connect the workspaces, local notebook, presentation, guided experiments and learning content.
- `serve.cjs` serves the static runtime locally. The workflow verifies the scientific test suite and stages an explicit list of runtime files for GitHub Pages.

## Deployment

Configure **Settings → Pages → Source → GitHub Actions** in the new repository. Push `main` or run **Deploy NANOCORE** from the Actions tab. The workflow publishes `index.html` at the root of the Pages artifact. See [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Attribution

The original NANOCORE Nano Transistor Lab HTML, supplied as `nanomosfet shi.html`, contributed the numerical model, device and circuit renderers, interactive graphs and film. The original animation displays an IEEE Nanotechnology Council credit on its title card. Obsidian Edition adds the redesigned interface, research and education workspaces, test suite and static deployment configuration.

## Future work

Potential extensions include calibrated short-channel and temperature models, keyboard annotation of plots, and notebook import for exchanging lab sessions across browsers.
