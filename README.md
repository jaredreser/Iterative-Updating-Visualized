# Iterative Updating Visualized

Walk through a circular Three.js gallery of Jared Edward Reser’s [Iterative Updating model](https://aithought.com/). The first-person camera starts at eye level, facing a slowly rotating glass brain. The outer wall exhibits all 53 numbered diagrams from *How to Build a Thinking AI*.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [the gallery](http://localhost:8000/) in a WebGL 2 browser. The project uses native ES modules. All diagrams, models, fonts and libraries are served locally. No npm install or build is required.

## Explore

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk around the sculpture | A and D, or left and right | Move the thumbstick sideways |
| Walk toward or away from what you see | W and S, or up and down | Move the thumbstick vertically |
| Look around | Drag the scene or use I, J, K and L | Drag outside the thumbstick |
| Turn between sculpture and wall | Space | Curved arrow |
| Read a diagram | Click it or press F to browse | Tap it or use the grid icon |
| Stop or resume rotation | P or the pause control | Pause control |
| Reset the camera | H, then Return to starting view | Help, then Return to starting view |

Hold Shift to walk faster. The figure index accepts a number or search text. In the reader, use the left and right arrow keys or swipe to change diagrams. Select **View on wall** to move to the corresponding exhibit. Reduced-motion preferences pause rotation by default.

## Scene

- `main.js` manages input and a camera constrained to the annular floor. The scene caches stationary architecture and caps drawing resolution. The renderer sleeps while the reader is open.
- `rotunda.js` builds the architecture, recessed lights, floor and display panels. Each panel maps to the figure numbers in `art/bays.json`. Wall previews use high-contrast cyan line work. The reader loads the original light or dark version of each diagram.
- `brain.js` groups the cortical, deep and cerebellar meshes under a common rotating transform. A depth prepass limits each surface to one visible glass layer. The shader uses local surface curvature, grazing angle and soft illumination without internal reflection or refraction.
- The full mesh has 153,300 triangles. The compact mesh for touch devices and software rendering has 48,400. Both are in the same local coordinates. Each binary begins with three little-endian unsigned 32-bit values giving vertex count, index count and compressed vertex byte length. Meshoptimizer vertex and index streams follow. Each vertex has four signed 16-bit components. Divide XYZ by 2,048 and ambient visibility by 255. Indices are unsigned 16-bit integers.
- Future neuron and label layers can attach to the anatomy group and use its local coordinates. This version contains no simulated neural activity.

Run `node tests/validate.mjs` with Node 20 or newer to verify mesh decoding, figure coverage and all 53 wall destinations.

## Credits

The original gallery code uses the repository’s [MIT license](LICENSE). The included assets retain their own licenses.

- [Brain AS](https://commons.wikimedia.org/wiki/File:Brain_AS.stl) by AgnieszkaStarostecka, 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The STL was separated into parts, simplified, smoothed, reoriented, scaled and compressed. Ambient visibility and translucent shading were added. It is a visualization model for the gallery.
- Figures by Jared Edward Reser, Ph.D., [AI Thought](https://aithought.com/), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The [figure credits](art/CREDITS.md) and [manifest](art/figures.json) include adaptation details and image links. The article's license also applies to the gallery adaptations of the figures.
- [Three.js r180](https://threejs.org/) and [meshoptimizer 1.3.0](https://github.com/zeux/meshoptimizer) are distributed under their respective MIT licenses in `vendor/`. The DM Sans fonts use the SIL Open Font License in the same directory.
