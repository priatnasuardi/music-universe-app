/* Shared catalogue + artwork for the app screens (index.html).
   Classic script (no modules) so the app also works when opened straight from disk. */
window.MU = (() => {
  // Album artwork exported from Music Universe.pen
  const ART = {
    lowTideHours: 'images/eLH1L.jpeg',   // generated.png   – sunset
    saltwaterBlue: 'images/KMwz0.jpeg',  // generated-1.png
    paperSun: 'images/d7qH58.jpeg',      // generated-2.png
    glassCoast: 'images/Lcviu.jpeg',     // generated-3.png
    fieldNotes: 'images/SdI2o.jpeg',     // generated-4.png
    nightFerry: 'images/iafAj.jpeg',     // generated-5.png
  };

  // kind: 'own' = owned (free), 'stream' = streams (uses time), 'buy' = not available, buy to play
  // Tracks (names, kinds, durations, mock audio) come from js/catalog.js.
  const ALBUM = {
    title: 'Low Tide Hours',
    artist: 'Mira Calloway',
    art: ART.lowTideHours,
    ownAllPrice: 7.49,
    trackPrice: 1.29,
    tracks: window.MU_CATALOG.albums.find(a => a.title === 'Low Tide Hours').tracks.map(t => ({ ...t })),
  };

  // Neighbouring albums shown in the Explore constellation (design coordinates = planet centre)
  const NEIGHBOURS = [
    { name: 'Glass Coast',    artist: 'Mira Calloway', art: ART.glassCoast,    x: 70,  y: 180, size: 52, opacity: .55 },
    { name: 'Night Ferry',    artist: 'Oslo Rooms',    art: ART.nightFerry,    x: 318, y: 196, size: 68, opacity: .8 },
    { name: 'Saltwater Blue', artist: 'Mira Calloway', art: ART.saltwaterBlue, x: 322, y: 612, size: 60, opacity: .75 },
    { name: 'Field Notes',    artist: 'June Archer',   art: ART.fieldNotes,    x: 64,  y: 630, size: 44, opacity: .5 },
  ];
  const PAPER_SUN = { art: ART.paperSun, x: 208, y: 128, size: 30, opacity: .35 };

  return { ART, ALBUM, NEIGHBOURS, PAPER_SUN };
})();
