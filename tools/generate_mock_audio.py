#!/usr/bin/env python3
"""Generate mock audio for every track in the Music Universe catalogue.

Writes:
  audio/<album-slug>/<NN>-<track-slug>.mp3        (MP3, mono, 48 kbps — streaming)
  audio-flac/<album-slug>/<NN>-<track-slug>.flac  (FLAC, mono, 16-bit 44.1 kHz — owned/offline, not in git)
  js/catalog.js                              (single source of truth for albums + tracks)

Requires numpy, lameenc and soundfile (`python3 -m pip install --user numpy lameenc soundfile`). Run from anywhere:
  python3 tools/generate_mock_audio.py
"""
import json
import re
import shutil
from pathlib import Path

import lameenc
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SR = 22050
FLAC_SR = 44100

ART = ['eLH1L.jpeg', 'KMwz0.jpeg', 'd7qH58.jpeg', 'Lcviu.jpeg', 'SdI2o.jpeg', 'iafAj.jpeg']
GENRES = ['Ambient', 'Indie Folk', 'Electronic', 'Jazz', 'Post-Rock']

# Same order as the planets in universe.html (Paper Sun, the album of the month, is last).
ALBUMS = [
    ('Low Tide Hours', 'Mira Calloway', 0, 0),
    ('Saltwater Blue', 'Mira Calloway', 0, 1),
    ('Quiet Rooms', 'Halden', 0, 4),
    ('Undercurrent', 'Oslo Rooms', 0, 5),
    ('Glass Coast', 'Mira Calloway', 1, 3),
    ('Field Notes', 'June Archer', 1, 4),
    ('Harbour Songs', 'June Archer', 1, 1),
    ('Night Ferry', 'Oslo Rooms', 2, 5),
    ('Neon Shoals', 'Vektor', 2, 2),
    ('Static Bloom', 'Vektor', 2, 3),
    ('Blue Hour Trio', 'Ines Moreau', 3, 4),
    ('Smoke Rings', 'Ines Moreau', 3, 1),
    ('Long Horizon', 'Tremor Lines', 4, 0),
    ('Northern Wires', 'Tremor Lines', 4, 3),
    ('Glacier Static', 'Halden', 4, 5),
    ('Fog Index', 'Halden', 0, 2),
    ('Still Water Radio', 'Mira Calloway', 0, 3),
    ('Soft Machines', 'Lumen Hall', 0, 1),
    ('Pine & Ember', 'June Archer', 1, 0),
    ('Wild Orchard', 'The Lantern Club', 1, 5),
    ('Kitchen Light', 'Rosa Vane', 1, 2),
    ('Pulse Garden', 'Vektor', 2, 4),
    ('Chrome Tides', 'Nova Drift', 2, 0),
    ('Afterhours Grid', 'Oslo Rooms', 2, 1),
    ('Velvet Corner', 'Ines Moreau', 3, 2),
    ('After the Last Set', 'The Moreau Quartet', 3, 5),
    ('Brass Weather', 'Theo Lindqvist', 3, 0),
    ('Signal Fires', 'Tremor Lines', 4, 1),
    ('Coastline Collapse', 'Echo Cartography', 4, 4),
    ('We Were Satellites', 'Halden', 4, 2),
    ('Paper Sun', 'Halden', -1, 2),
]
NAMES = ['Salt Lines', 'Undertow', 'Glasshouse', 'Harbour Lights', 'Paper Moons', 'Slow Weather',
         'Northbound', 'Tidewater', 'Low Hum', 'Afterglow', 'Drift', 'Coda']
KINDS = ['own', 'stream', 'stream', 'own', 'stream', 'buy', 'own', 'stream', 'buy', 'stream']

# (bpm, chord intervals over the root) per genre; key -1 = album of the month
STYLE = {
    0: (68, [0, 7, 12, 16]),
    1: (96, [0, 4, 7, 12]),
    2: (120, [0, 7, 10, 15]),
    3: (88, [0, 4, 10, 14]),
    4: (104, [0, 7, 12, 15]),
    -1: (92, [0, 4, 7, 11]),
}
PROGRESSION = [0, 9, 5, 7]  # I – vi – IV – V (semitones)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def note(freq, t, harmonics=(1.0, .35, .15)):
    return sum(a * np.sin(2 * np.pi * freq * (h + 1) * t) for h, a in enumerate(harmonics))


def synth(album_i, track_i, genre, seconds, sr=SR):
    rng = np.random.default_rng(album_i * 100 + track_i)
    bpm, chord = STYLE[genre]
    beat = 60 / bpm
    root = 110 * 2 ** (((album_i * 5 + track_i * 2) % 12) / 12)
    n = int(seconds * sr)
    t = np.arange(n) / sr
    out = np.zeros(n)

    bar = beat * 4
    for b in range(int(np.ceil(seconds / bar))):
        start = int(b * bar * sr)
        end = min(n, int((b + 1) * bar * sr))
        if start >= n:
            break
        seg = t[start:end] - t[start]
        base = root * 2 ** (PROGRESSION[b % 4] / 12)
        env = np.minimum(1, seg / .4) * np.minimum(1, np.maximum(0, bar - seg) / .4)
        pad = sum(note(base * 2 ** (iv / 12), seg, (1, .2)) for iv in chord) * .08 * env
        bass = np.sin(2 * np.pi * base / 2 * seg) * .22 * env
        out[start:end] += pad + bass

        # arpeggio / melody: one pluck per 8th note
        step = beat / 2
        for s in range(8):
            ps = start + int(s * step * sr)
            if ps >= end:
                break
            if genre == 0 and s % 2:
                continue
            iv = chord[(s + rng.integers(0, 2)) % len(chord)] + 12
            pe = min(n, ps + int(step * 1.6 * sr))
            st = t[ps:pe] - t[ps]
            out[ps:pe] += note(base * 2 ** (iv / 12), st, (1, .4, .1)) * np.exp(-st * 6) * .16

        if genre in (2, 4):
            for s in range(4):
                ks = start + int(s * beat * sr)
                if ks >= end:
                    break
                ke = min(n, ks + int(.25 * sr))
                kt = t[ks:ke] - t[ks]
                out[ks:ke] += np.sin(2 * np.pi * (50 + 90 * np.exp(-kt * 30)) * kt) * np.exp(-kt * 14) * .5

    fade = int(1.5 * sr)
    out[:fade] *= np.linspace(0, 1, fade)
    out[-fade:] *= np.linspace(1, 0, fade)
    out /= max(1e-9, np.abs(out).max()) / .85
    return (out * 32767).astype(np.int16)


def encode_mp3(samples):
    enc = lameenc.Encoder()
    enc.set_bit_rate(48)
    enc.set_in_sample_rate(SR)
    enc.set_channels(1)
    enc.set_quality(5)
    return enc.encode(samples.tobytes()) + enc.flush()


def main():
    audio_dir, flac_dir = ROOT / 'audio', ROOT / 'audio-flac'
    for d in (audio_dir, flac_dir):
        if d.exists():
            shutil.rmtree(d)
    catalog = []
    for i, (title, artist, genre, art) in enumerate(ALBUMS):
        count = 10 if i == 0 else 5 + i % 4
        tracks = []
        album_dir = audio_dir / slug(title)
        album_dir.mkdir(parents=True)
        (flac_dir / slug(title)).mkdir(parents=True)
        for k in range(count):
            name = NAMES[k] if i == 0 else NAMES[(k + i * 3) % len(NAMES)]
            dur = 28 + (i * 7 + k * 5) % 21
            rel = f'audio/{slug(title)}/{k + 1:02d}-{slug(name)}.mp3'
            (ROOT / rel).write_bytes(encode_mp3(synth(i, k, genre, dur)))
            flac = f'audio-flac/{slug(title)}/{k + 1:02d}-{slug(name)}.flac'
            sf.write(ROOT / flac, synth(i, k, genre, dur, FLAC_SR), FLAC_SR, format='FLAC', subtype='PCM_16')
            tracks.append({'name': name, 'kind': KINDS[(k + i) % len(KINDS)], 'dur': dur, 'src': rel, 'flac': flac})
        catalog.append({
            'title': title, 'artist': artist,
            'genre': GENRES[genre] if genre >= 0 else 'Album of the month',
            'art': f'images/{ART[art]}', 'tracks': tracks,
        })
        print(f'{title}: {count} tracks')

    js = ('/* Generated by tools/generate_mock_audio.py — do not edit by hand. */\n'
          f'window.MU_CATALOG = {json.dumps({"albums": catalog}, indent=1)};\n')
    (ROOT / 'js' / 'catalog.js').write_text(js)
    print(f'{sum(len(a["tracks"]) for a in catalog)} tracks written')


if __name__ == '__main__':
    main()
