# Music Universe

Code for the **Music Universe.pen** design. It's plain HTML, CSS and JavaScript, so there's nothing to install and no build step.

| File | What it is |
| --- | --- |
| `index.html` | The app: **Explore**, **Album Orbit** and **Now Playing** screens (`#/explore`, `#/album-orbit`, `#/now-playing`) |
| `universe.html` | The live 3D universe prototype (genre galaxies orbiting the album of the month) |
| `css/app.css` | Styles. Design tokens (colors, fonts, radii) are CSS variables at the top |
| `js/data.js` | Album, tracks and artwork. Edit this to change the content |
| `js/app.js` | Screens, orbit animation, playback and streaming-time logic |
| `js/icons.js` | Lucide icons used in the design, inlined |
| `images/` | Album artwork exported from the design |
| `owned.html` | Library of all albums and tracks, with per-track preview playback |
| `js/catalog.js` | Generated album/track catalog shared by every page (don't edit by hand) |
| `audio/` | Generated mock MP3 for every track |
| `tools/generate_mock_audio.py` | Regenerates `audio/` and `js/catalog.js` |

## Mock audio

Every track has a short synthesized MP3 (28–48 s), so you can test the players. To regenerate it:

```sh
python3 -m pip install --user numpy lameenc
python3 tools/generate_mock_audio.py
```

## Run it in VS Code

1. **File → Open Folder…** and pick this `music-universe-app` folder.
2. Install the recommended **Live Server** extension (VS Code will prompt you).
3. Right-click `index.html` → **Open with Live Server**. The app opens at http://127.0.0.1:5500 and reloads on save.

No Live Server? Double-clicking `index.html` also works. You can also run any static server from this folder, for example `npx serve .` or `python -m http.server`.

## How the screens connect

- **Explore**: drag to spin the orbit. Tap the planet to open the album. Tap the mini player to open Now Playing. Tap *Swipe to orbit · pinch to dive* or a neighbouring planet to dive into the 3D universe.
- **Album Orbit**: drag to spin. Tap a track to select it. **Stream/Play** starts it. **Own** buys it.
- **Now Playing**: play/pause, previous/next, shuffle and repeat. Tap an up-next dot to jump to it. Streaming tracks use up your monthly time; owned ones are free.
- **universe.html**: the pill at the top right brings you back to the app.
