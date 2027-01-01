# Forma 1:10 | RC Car Teardown Studio

**Interactive 3D visualization and engineering education**

A browser-based experience for exploring a generic 1:10 scale open-wheel RC car. The interactive 3D scene combines a progressive teardown, subsystem annotations, studio views and a component comparison gallery.

![Original studio illustration of the RC car](src/assets/images/rc_car_front_three_quarter_1798198735547.jpg)

## Features

- Procedural Three.js model with named mechanical and electronic subsystems.
- Interactive teardown viewport, camera controls and visual focus on parts.
- Studio reference plates, comparison view and image download.
- Client-side 3D model export and a recorded tour.

![Generated cutaway illustration](src/assets/images/rc_car_cutaway_exposed_1798198740312.jpg)

[Watch the recorded tour](public/rc-car-tour-1080p.mp4) · [Asset provenance](ASSETS.md)

## Stack

React, TypeScript, Vite, Three.js, Web Audio API and procedural Canvas textures.

## Run locally

```bash
git clone https://github.com/venkatesh-kn-12/rc-car.git
cd rc-car
bun install
bun run dev
```

Open the address displayed by Vite. A browser with hardware-accelerated WebGL is recommended.

```bash
bun run lint
bun run build
```

## Source guide

- [Scene geometry and materials](src/scene/)
- [Interactive components](src/components/)
- [Data and studio definitions](src/data/)
- [Asset credits and provenance](ASSETS.md)

**Scope:** illustrative educational model; dimensions and performance figures are approximate, not validated hardware specifications. See [LICENSE](LICENSE).
