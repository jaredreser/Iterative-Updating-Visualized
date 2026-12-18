# Iterative Updating Visualized

Walk through a monochrome classical rotunda built in Three.js and explore a gallery of Jared Edward Reser’s [Iterative Updating model](https://aithought.com/). The first-person camera starts at eye level, facing a slowly rotating translucent brain. The outer wall exhibits all 53 numbered diagrams from *How to Build a Thinking AI*.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [the gallery](http://localhost:8000/) in a WebGL 2 browser. The project uses native ES modules. All diagrams, models, fonts and libraries are served locally. No npm install or build is required.

## Five More Minutes

The story starts in bed in the dark. All four opening ensembles are active together as the sleeper thinks about the alarm, the bed, the chair and the door. The underlined word follows the current line. Longer thoughts get more reading time.

The row shows the last item to leave in a black circle on the left, four active items in white and the next item in black on the right. Five neurons across the two hemispheres represent each letter. At the first change, Chair drops out and Early joins Alarm, Bed and Door. The five C cells dim and the five E cells light up. The other 15 active neurons stay active.

The story follows 23 memory states. Getting ready, Leave and Quarter to nine each persist across eight consecutive states. The train of thought returns to the bedroom when the phone vibrates. At the final line, Wake up, X button, Yesterday and Snooze are active. None of the original four items remains. After a pause for the last line, replay starts a fresh episode at Alarm.

Tap **Five More Minutes** to read all 26 lines and the sets they belong to. Select any line to pause on that thought and inspect the neurons. The playback controls beside the title go one thought at a time. The large letter row advances a full memory state when paused. Use Play to continue walking through the story.

The positions of the cells, their branching patterns and the time spent on each line illustrate the iterative updating model. The letters have no measured cortical locations in this demonstration.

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
| Inspect a single thought | Use the previous or next control beside the title | Tap the previous or next control |
| Read the story and jump to any line | Click the story title and select a line | Tap the story title and select a line |
| Advance one memory state | N, or click the letters while paused | Pause, then tap the letters |
| Reset camera and sequence | H, then Reset view and ensembles | Help, then Reset view and ensembles |

Press R to restart the story at Alarm. The brain starts at 15% opacity. Move the slider down to zero to see the neurons alone. It also works while rotation is paused. Hold Shift to walk faster. The figure index accepts a number or search text. In the reader, use the left and right arrow keys or swipe to change diagrams. Select **View on wall** to move to the corresponding exhibit. Reduced-motion preferences pause both animations by default.

## Scene

- `main.js` manages input and the first-person camera. The scene caches stationary architecture and caps drawing resolution. The renderer sleeps while the reader is open.
- `navigation.js` moves the viewer relative to their heading. You can cross the plinth, walk under the sculpture or follow the edge of the room inside the columns.
- `story.js` holds the words, thoughts, exact memory sets and display times. `narrative.js` connects the current thought, full story and playback controls.
- `ensembles.js` identifies the incoming and outgoing letters by comparing adjacent states. Only items that change position slide left. The row and the cortical activity share one timeline, including pause, single steps and restart.
- `cortical-sites.js` stores 130 cell centers in local brain coordinates. `neurites.js` builds deterministic, tapering 3D branches. `neurons.js` draws the cells with camera-facing text and reduces label overlap. The cells and branches use two instanced draws between the background diffusion pass and the glass.
- `rotunda.js` builds a coffered vault with an open oculus, 18 fluted Ionic columns, a stepped plinth and framed exhibits. `marble.js` handles the stone, light and Greek key borders. Each panel maps to the figure numbers in `art/bays.json`. Wall previews use black ink and serif titles on white panels. The reader loads the original light or dark version of each diagram.
- `brain.js` groups the cortical, deep and cerebellar meshes under a common rotating transform. A depth prepass limits each surface to one visible glass layer. The shader uses the surface angle and ambient visibility to give the folds a fine graphite edge. A separate pass softens the distant architecture inside the silhouette, leaving the internal layer sharp. There are no internal reflections.
- The full mesh has 153,300 triangles. The compact mesh for touch devices and software rendering has 48,400. Both are in the same local coordinates. Each binary begins with three little-endian unsigned 32-bit values giving vertex count, index count and compressed vertex byte length. Meshoptimizer vertex and index streams follow. Each vertex has four signed 16-bit components. Divide XYZ by 2,048 and ambient visibility by 255. Indices are unsigned 16-bit integers.

Run `node tests/validate.mjs` with Node 20 or newer to verify free movement, all 26 thoughts, all 23 memory states, synchronized activation, cortical placement in both brain meshes, figure coverage and all 53 wall destinations.

## Credits

The original gallery code uses the repository’s [MIT license](LICENSE). The included assets retain their own licenses.

- [Brain AS](https://commons.wikimedia.org/wiki/File:Brain_AS.stl) by AgnieszkaStarostecka, 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The STL was separated into parts, simplified, smoothed, reoriented, scaled and compressed. Ambient visibility and translucent shading were added. It is a visualization model for the gallery.
- Figures by Jared Edward Reser, Ph.D., [AI Thought](https://aithought.com/), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The [figure credits](art/CREDITS.md) and [manifest](art/figures.json) include adaptation details and image links. The article's license also applies to the gallery adaptations of the figures.
- [Three.js r180](https://threejs.org/) and [meshoptimizer 1.3.0](https://github.com/zeux/meshoptimizer) are distributed under their respective MIT licenses in `vendor/`. DM Sans and Cormorant Garamond use the SIL Open Font License. Their notices are in the same directory.
