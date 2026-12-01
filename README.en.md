# Aquarium Flow Simulator

[Türkçe](README.md) | **English**

A tool that computes how water moves in an aquarium, in 3D, right in the browser. Draw the tank, place baffles,
rocks, wave pumps and the return pump; see the speed map, the streamlines and where debris will collect.

**Live version:** https://egerisen.github.io/akvaryum-akinti/

![Flow created by the wave pumps and the return pump: horizontal slice at pump height (34 cm), moving particles](docs/flow-2d-en.gif)

- **Flow solver:** Lattice-Boltzmann (D3Q19) with the Smagorinsky turbulence model; runs on the graphics card
  (WebGL2), or on the CPU (Web Worker) where that is not supported.
- **Layout:** rectangular or free-form tank, full / partial height baffles (overflow weir), stackable rocks,
  wave pumps, return pump and filter intake.
- **Results:** speed map as a 2D slice / at the bottom / averaged over depth, 2D and 3D streamlines, dead volume,
  flow at the bottom, tank turnover, debris (particle) settling test, objects drifting with the flow.
- Layouts are saved in the browser and can be exported / imported as JSON.
- The interface is in Turkish and English; switch with the **TR / EN** button in the top-right corner.

The results are an engineering estimate; see the "About the model" window in the app for details.

## Screenshots

**2D plan**: speed map at 15 cm height, streamlines, rocks; the settings of the selected rock on the right:

![2D plan view](docs/screen-2d-en.png)

**3D view**: streamlines starting at the pumps and throughout the volume, stacked rocks:

![3D view](docs/screen-3d-en.png)

<p align="center"><img src="docs/flow-3d-en.gif" alt="Aquarium and streamlines rotating in the 3D view" width="640"></p>

## Running

```
npm install      # first time only
npm run dev      # development server: http://localhost:5173
npm run build    # dist/index.html — a single file you can open by double-clicking
```

On Windows you can also just double-click `BASLAT.bat`.

## Folder structure

```
src/
  main.jsx, App.jsx          entry point, keyboard shortcuts
  i18n.js                    Turkish / English texts and translation helpers
  styles.css                 all styles
  components/
    Header.jsx               top bar (2D/3D, undo, examples, import/export, language)
    Toolbar.jsx              left toolbar
    Stage.jsx                canvases, mouse interaction, render loop
    StageOverlays.jsx        map label, status badge, colour legend
    Inspector.jsx            settings of the selected item (pump, baffle, rock, tank, intake, object)
    cards/                   Aquarium, View, Flow solver, Results, Debris test cards
    InfoModal.jsx            "About the model" window
    fields.jsx               number input, row, checkbox components
  state/
    store.js                 small external state store (useSyncExternalStore)
    runtime.js               shared state: store (React), sim (solver data), view/camera
    engine.js                actions: editing, undo, solver management, tests
  lib/
    utils.js                 constants, D3Q19 lattice, colour scale
    geometry.js              polygon, baffle, rock and pump geometry
    model.js                 examples, validation, localStorage persistence
    setup.js                 solver grid and boundary conditions
    gpu.js                   WebGL2 LBM solver
    lbmWorker.js             CPU solver (Web Worker)
    solver.js                solver management (start / convergence / stop)
    field.js                 plan map, streamlines, metrics
    particles.js             object and particle tracking
    render2d.js, render3d.js canvas rendering
```

React only manages the interface; the flow field, particles and canvas drawing change every frame, so they are
kept outside React state (`sim`, `view`, `cam`).

The layout and settings are stored in the browser under the key `akinti-sim-v3`. Add `?reset` to the address to
clear them.
