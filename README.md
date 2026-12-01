# Music Universe

Code for the **Music Universe.pen** design. It's plain HTML, CSS and JavaScript, so there's nothing to install and no build step.

| File | What it is |
| --- | --- |
| `index.html` | The app: **Explore**, **Album Orbit** and **Now Playing** screens (`#/explore`, `#/album-orbit`, `#/now-playing`) |
| `universe.html` | The live 3D universe prototype (genre galaxies orbiting the album of the month; each galaxy's best-selling album is its sun, with the genre's other albums orbiting it; the **Popular** chip re-arranges every song by play count: most played in the centre, each genre stretched out as its own arm where a song's distance grows as its (mock) plays drop, play counts shown on every song, and colour-coded lines link each song to the nearest more-played song of the same genre) |
| `css/app.css` | Styles. Design tokens (colors, fonts, radii) are CSS variables at the top |
| `js/data.js` | Album, tracks and artwork. Edit this to change the content |
| `js/app.js` | Screens, orbit animation, playback and streaming-time logic |
| `js/icons.js` | Lucide icons used in the design, inlined |
| `images/` | Album artwork exported from the design |
| `owned.html` | Library of all albums and tracks, with per-track preview playback |
| `cart.html` | Cart (add more tracks/albums), checkout form and order confirmation (`#cart`, `#checkout`, `#done`) |
| `js/cart.js` | Cart and purchases store (`window.MUCart`), saved in `localStorage` |
| `js/catalog.js` | Generated album/track catalog shared by every page (don't edit by hand) |
| `js/offline.js` | Owned-track FLAC playback and offline downloads (`window.MUOffline`) |
| `audio/` | Generated mock MP3 for every track (streaming) |
| `audio-flac/` | Generated lossless FLAC for every track (owned/offline). Not in git, so generate it locally |
| `tools/generate_mock_audio.py` | Regenerates `audio/`, `audio-flac/` and `js/catalog.js` |

## Mock audio

Every track has a short synthesized clip (28–48 s), so you can test the players. Streaming uses a small MP3 (48 kbps). Owned tracks play a lossless FLAC (16-bit, 44.1 kHz). The FLAC files (~150 MB) are kept out of git, so after cloning, run:

```sh
python3 -m pip install --user numpy lameenc soundfile
python3 tools/generate_mock_audio.py
```

Without `audio-flac/`, owned tracks fall back to the MP3.

## Offline listening

Owned tracks are saved for offline use automatically. `js/offline.js` downloads each owned track's FLAC into the browser's Cache Storage (`mu-owned-audio`) in the background on every page, and again right after checkout. `sw.js` serves those files (with Range support) and the app pages when there's no connection, so the library and owned tracks keep working offline; streaming tracks still need the network. The **Owned** page shows download progress and has **Remove downloads** / **Download** buttons.

Offline storage needs a secure context: `http://localhost` or https. Over a plain LAN address such as `http://192.168.x.x` on a phone, owned tracks still play in FLAC but aren't saved offline.

## Run it in VS Code

1. **File → Open Folder…** and pick this `music-universe-app` folder.
2. Install the recommended **Live Server** extension (VS Code will prompt you).
3. Right-click `index.html` → **Open with Live Server**. The app opens at http://127.0.0.1:5500 and reloads on save.

No Live Server? Double-clicking `index.html` also works. You can also run any static server from this folder, for example `npx serve .` or `python -m http.server`.

## How the screens connect

- **Explore**: drag to spin the orbit. Tap the planet to open the album. Tap the mini player to open Now Playing. Tap *Swipe to orbit · pinch to dive* or a neighbouring planet to dive into the 3D universe.
- **Album Orbit**: drag to spin. Tap a track to select it. **Stream/Play** starts it. **Own** adds it to the cart; **Own all** adds the whole album at a discount.
- **Now Playing**: play/pause, previous/next, shuffle and repeat. Tap an up-next dot to jump to it. Streaming tracks use up your monthly time; owned ones are free.
- **universe.html**: the pill at the top right brings you back to the app. **OWN** in the player adds the playing track to the cart; the bag icon opens the cart.
- **Cart** (`cart.html`): remove items, add more tracks or whole albums (an album replaces its single tracks), then **Checkout**. The checkout is a standard form (contact, billing, card) in **test mode**: no payment gateway is connected yet, nothing is charged, and card details are only format-checked, never stored. Use test card `4242 4242 4242 4242`. After placing the order, purchased tracks are marked owned on every page and play for free. To reset, clear the site's `localStorage` (`mu.cart`, `mu.owned`, `mu.orders`).
- **Payment gateway (later)**: replace the simulated `setTimeout` in the checkout form's submit handler in `cart.html` with the gateway's hosted checkout or tokenization, and call `MUCart.checkout()` only after the payment is confirmed.
