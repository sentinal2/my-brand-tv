/* Designs, photo backgrounds and built-in wallpapers, shared by the TV (tv/app.js) and the phone remote. */
window.MBTV_PRESETS = [
  ["misty-coast", "Misty coast"], ["quiet-cove", "Quiet cove"], ["forest-mist", "Forest mist"],
  ["mountain-valley", "Mountain valley"], ["desert-dunes", "Desert dunes"], ["blue-peaks", "Blue peaks"],
  ["city-dusk", "City at dusk"], ["golden-hour", "Golden hour"],
  // Nature photos from Unsplash (free to use under the Unsplash License). Photographers are credited in README.md.
  ["alpine-lake", "Alpine lake"], ["golden-larches", "Golden larches"], ["lavender-fields", "Lavender fields"],
  ["northern-lights", "Northern lights"], ["ocean-sunset", "Ocean sunset"], ["rice-terraces", "Rice terraces"],
  ["river-canyon", "River canyon"], ["snowy-summit", "Snowy summit"], ["starry-peaks", "Starry peaks"],
  ["tropical-lagoon", "Tropical lagoon"], ["waterfall-pool", "Waterfall pool"], ["wildflower-meadow", "Wildflower meadow"]
];

// Where a photo background lives, relative to tv/. The phone remote uses the same answer with "../tv/" in front.
// type "preset": a photo that comes with the app. type "photo": one the person sent from their phone (server only).
window.MBTV_photoPath = function (bg, thumb) {
  if (bg && bg.type === "photo") return "../photos/" + bg.id + (thumb ? "-t" : "") + ".jpg";
  var id = bg && bg.type === "preset" ? bg.id : "misty-coast";
  return "backgrounds/" + (thumb ? "thumbs/" : "") + id + ".jpg";
};

// Wallpapers that come with the app. They are recipes for Wallpaper Studio, painted on the TV itself.
window.MBTV_BUILTIN = [
  { id: "b-aurora", name: "Northern lights", r: { style: "aurora", palette: "aurora", seed: 7, detail: "balanced", grain: "soft", light: "dusk" } },
  { id: "b-silk", name: "Lavender silk", r: { style: "mesh", palette: "lavender", seed: 42, detail: "balanced", grain: "soft", light: "dusk" } },
  { id: "b-peaks", name: "Sunset peaks", r: { style: "peaks", palette: "sunset", seed: 11, detail: "rich", grain: "soft", light: "dusk" } },
  { id: "b-retro", name: "Neon drive", r: { style: "retro", palette: "neon", seed: 3, detail: "balanced", grain: "soft", light: "dusk" } },
  { id: "b-ocean", name: "Ocean waves", r: { style: "waves", palette: "ocean", seed: 21, detail: "balanced", grain: "soft", light: "dusk" } },
  { id: "b-nebula", name: "Deep space", r: { style: "nebula", palette: "midnight", seed: 5, detail: "rich", grain: "off", light: "dusk" } }
];

// A design is a whole look in one pick. Every part of it can still be changed row by row in Appearance.
window.MBTV_DESIGNS = [
  { id: "shore", name: "Shore", desc: "Glass tiles over a photo", p: { layout: "grid", tiles: "glass", labels: "both", logo: "white", font: "modern", clock: "show", bg: { type: "preset", id: "misty-coast" } } },
  { id: "icons", name: "App Icons", desc: "Colorful icons in a row", p: { layout: "icons", tiles: "brand", labels: "both", logo: "brand", font: "modern", clock: "show", bg: { type: "preset", id: "mountain-valley" } } },
  { id: "dock", name: "Dock", desc: "A calm dock under a big clock", p: { layout: "dock", tiles: "glass", labels: "logo", logo: "white", font: "modern", clock: "show", bg: { type: "gen", id: "b-silk" } } },
  { id: "aurora", name: "Aurora", desc: "Spotlight under the northern lights", p: { layout: "spotlight", tiles: "dark", labels: "both", logo: "white", font: "modern", clock: "show", bg: { type: "gen", id: "b-aurora" } } },
  { id: "mosaic", name: "Mosaic", desc: "Bold brand tiles, one big favorite", p: { layout: "mosaic", tiles: "brand", labels: "both", logo: "white", font: "grotesk", clock: "show", bg: { type: "preset", id: "city-dusk" } } },
  { id: "sidebar", name: "Sidebar", desc: "A list with a big preview", p: { layout: "sidebar", tiles: "frost", labels: "both", logo: "white", font: "elegant", clock: "show", bg: { type: "gen", id: "b-peaks" } } },
  { id: "neon", name: "Neon", desc: "Synthwave nights", p: { layout: "grid", tiles: "dark", labels: "both", logo: "brand", font: "grotesk", clock: "show", bg: { type: "gen", id: "b-retro" } } },
  { id: "minimal", name: "Minimal", desc: "Just the time and your logos", p: { layout: "minimal", tiles: "clear", labels: "logo", logo: "white", font: "modern", clock: "show", bg: { type: "preset", id: "forest-mist" } } }
];
