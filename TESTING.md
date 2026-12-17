# NANOCORE test record

## Scientific regression

`npm test` runs the Node test runner. It compared eight computed quantities at 210 operating points against the supplied source. All comparisons matched exactly. A second test verified five cutoff, zero-drain, linear, and saturation cases. The suite uses the byte-identical local backup when present and an extracted reference implementation in a fresh checkout.

The compared quantities are drain current, DC power, static resistance, transconductance, source-end oxide field, WKB transmission, oxide capacitance and gate overdrive. Cases span all three presets, 10–120 nm gate lengths, 0.7–4 nm oxide thicknesses, zero bias, the 0.45 V threshold and maximum bias.

## Browser testing

`npm run test:browser` passed in installed Edge and Chrome through Playwright. Both runs exercised:

- All sidebar routes, sidebar collapse, four parameter sliders, typed values, presets and reset
- Component picking, switching, demo controls, camera rotation, pan, zoom, orbit and device visualizations
- Field and circuit views, live I–V pointer input, pinned point restoration and graph exports
- WKB comparison, synchronized geometry views, guided experiments, notebook creation and deletion, timeline playback, search, persistence and restoration
- Input validation for parameter sweeps, overlaid results, report data and image downloads, and the browser print action
- Learning Studio, both film chapters, film controls, fullscreen, presentation controls and help
- 1920 × 1080, 1366 × 768, 1280 × 720, 820 × 1180 and 390 × 844 layouts, plus Canvas device fallback with WebGL 2 disabled

The captured runs reported zero HTTP asset errors, failed network requests, uncaught exceptions or console errors. The downloadable report image and data files were verified via download events. The browser print button was tested through its print invocation.

[Desktop screenshot](screenshots/desktop.png) · [Mobile screenshot](screenshots/mobile.png)

## Scope

The browser runs use desktop browser engines and emulated screen sizes. They cover the WebGL path with headless GPU support and a forced Canvas fallback. The tests do not provide benchmarks on conference hardware or a physical phone.

