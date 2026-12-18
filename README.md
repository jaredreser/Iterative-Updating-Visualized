# Iterative Updating Visualized

Walk through a monochrome classical rotunda built in Three.js and explore a gallery of Jared Edward Reser’s [Iterative Updating model](https://aithought.com/). The first-person camera starts at eye level, facing a slowly rotating translucent brain. The outer wall exhibits all 53 numbered diagrams from *How to Build a Thinking AI*.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [the gallery](http://localhost:8000/) in a WebGL 2 browser. The project uses native ES modules. All diagrams, models, fonts and libraries are served locally. No npm install or build is required.

## The ensemble sequence

The four black letters are the active ensembles. At the start these are A, B, C and D. The inactive position is empty and the white E is next. Every three seconds the letters slide one place to the left. A turns gray as E joins B, C and D, and F appears in white. Each update retains three of the four active ensembles, even as Z wraps to A.

The row is anchored beneath the brain and always faces the viewer. When you walk underneath or look away it moves to the foot of the screen. Pausing holds a complete set so you can inspect the transition without interrupting your walk. The sequence and the brain both pause while you read a diagram or open Help.

## Explore

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Step sideways | A and D, or left and right | Move the thumbstick sideways |
| Walk toward or away from what you see | W and S, or up and down | Move the thumbstick vertically |
| Look around | Drag the scene or use I, J, K and L | Drag outside the thumbstick |
| Turn between sculpture and wall | Space | Curved arrow |
| Read a diagram | Click it or press F to browse | Tap it or use the grid icon |
| Change brain opacity | Eye button and slider | Eye button and slider |
| Stop or resume the sequence and rotation | P or the pause control | Pause control |
| Advance one ensemble | N, or click the letters while paused | Pause, then tap the letters |
| Reset camera and sequence | H, then Reset view and ensembles | Help, then Reset view and ensembles |

Press R to restart just the sequence at A. The brain starts at 15% opacity. Move the slider down to zero to hide it. It also works while rotation is paused. Hold Shift to walk faster. The figure index accepts a number or search text. In the reader, use the left and right arrow keys or swipe to change diagrams. Select **View on wall** to move to the corresponding exhibit. Reduced-motion preferences pause both animations by default.

## Scene

- `main.js` manages input and the first-person camera. The scene caches stationary architecture and caps drawing resolution. The renderer sleeps while the reader is open.
- `navigation.js` moves the viewer relative to their heading. You can cross the plinth, walk under the sculpture or follow the edge of the room inside the columns.
- `ensembles.js` computes the active set, projects its position and shifts the SVG letters left. The sequence runs independently of the WebGL rendering rate. It illustrates a moving set of items and does not simulate individual neurons.
- `rotunda.js` builds a coffered vault with an open oculus, 18 fluted Ionic columns, a stepped plinth and framed exhibits. `marble.js` handles the stone, light and Greek key borders. Each panel maps to the figure numbers in `art/bays.json`. Wall previews use black ink and serif titles on white panels. The reader loads the original light or dark version of each diagram.
- `brain.js` groups the cortical, deep and cerebellar meshes under a common rotating transform. A depth prepass limits each surface to one visible glass layer. The shader uses the surface angle and ambient visibility to give the folds a fine graphite edge. A separate pass softens the distant architecture inside the silhouette, leaving the internal layer sharp. There are no internal reflections.
- The full mesh has 153,300 triangles. The compact mesh for touch devices and software rendering has 48,400. Both are in the same local coordinates. Each binary begins with three little-endian unsigned 32-bit values giving vertex count, index count and compressed vertex byte length. Meshoptimizer vertex and index streams follow. Each vertex has four signed 16-bit components. Divide XYZ by 2,048 and ambient visibility by 255. Indices are unsigned 16-bit integers.
- Future neuron and label layers can attach to the anatomy group and use its local coordinates.

Run `node tests/validate.mjs` with Node 20 or newer to verify free movement, alphabet transitions, mesh decoding, figure coverage and all 53 wall destinations.

## Credits

The original gallery code uses the repository’s [MIT license](LICENSE). The included assets retain their own licenses.

- [Brain AS](https://commons.wikimedia.org/wiki/File:Brain_AS.stl) by AgnieszkaStarostecka, 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The STL was separated into parts, simplified, smoothed, reoriented, scaled and compressed. Ambient visibility and translucent shading were added. It is a visualization model for the gallery.
- Figures by Jared Edward Reser, Ph.D., [AI Thought](https://aithought.com/), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The [figure credits](art/CREDITS.md) and [manifest](art/figures.json) include adaptation details and image links. The article's license also applies to the gallery adaptations of the figures.
- [Three.js r180](https://threejs.org/) and [meshoptimizer 1.3.0](https://github.com/zeux/meshoptimizer) are distributed under their respective MIT licenses in `vendor/`. DM Sans and Cormorant Garamond use the SIL Open Font License. Their notices are in the same directory.
