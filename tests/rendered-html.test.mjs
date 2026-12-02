import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { before, after } from "node:test";
import { fileURLToPath } from "node:url";
import { startSite } from "../desktop/static-site.cjs";

let server;
before(async () => { server = await startSite(fileURLToPath(new URL("../out/", import.meta.url)), 0); });
after(() => server && new Promise((resolve) => server.close(resolve)));
function render(path = "/") {
  return fetch(`http://127.0.0.1:${server.address().port}${path}`);
}

test("server-renders the Fretwise learning workspace", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Fretwise — Learn guitar scales musically<\/title>/i);
  assert.match(html, /Choose a scale/);
  assert.match(html, /Interactive fretboard/);
  assert.match(html, /Common progressions in/);
  assert.match(html, /Number system/);
  assert.match(html, /Practice loop/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("ships the requested scale-learning tools", async () => {
  const response = await render();
  const html = await response.text();

  for (const text of ["Explore", "Shapes", "Note trainer", "Improv", "Minor pentatonic", "Blues", "Dorian", "Mixolydian"]) {
    assert.match(html, new RegExp(text, "i"));
  }
});

test("includes an expanded progression library and chord coach with multiple barre options", async () => {
  const response = await render();
  const html = await response.text();

  for (const text of ["Arena minor", "Minor climb", "Metal pedal", "Night drive", "Chord coach", "How to play", "Cowboy / open voicing", "Root-6 barre option", "Root-5 barre option", "Root-6 E-shape barre", "Root-5 A-shape barre", "Low E → high e", "Hear this voicing", "Sound check"]) {
    assert.match(html, new RegExp(text, "i"));
  }
  assert.match(html, /70(?:<!-- -->)? progressions in the library/i);
});

test("builds practical root-6 and root-5 movable chord shapes", async () => {
  const source = await readFile(new URL("../app/scale-trainer.tsx", import.meta.url), "utf8");
  const barreHelper = source.slice(source.indexOf("function getBarreChordVoicings"), source.indexOf("function qualityName"));

  assert.match(barreHelper, /root6Fret/);
  assert.match(barreHelper, /root5Fret/);
  assert.match(barreHelper, /return \[makeVoicing\(true\), makeVoicing\(false\)\]/);
  assert.match(barreHelper, /maj: \[0, 2, 2, 1, 0, 0\]/);
  assert.match(barreHelper, /min: \[0, 2, 2, 0, 0, 0\]/);
  assert.match(barreHelper, /dom7: \[0, 2, 0, 1, 0, 0\]/);
  assert.match(barreHelper, /maj: \["x", 0, 2, 2, 2, 0\]/);
  assert.match(barreHelper, /min: \["x", 0, 2, 2, 1, 0\]/);
  assert.match(barreHelper, /dom7: \["x", 0, 2, 0, 2, 0\]/);
});

test("ships 70 progressions across every scale family", async () => {
  const source = await readFile(new URL("../app/scale-trainer.tsx", import.meta.url), "utf8");
  const library = source.slice(source.indexOf("const PROGRESSIONS"), source.indexOf("const MODE_COPY"));
  assert.equal(library.match(/\{ name: "/g)?.length, 70);

  for (const title of ["Axis reverse", "Gospel blues", "Festival jam", "Modal country", "Desert descent", "Sunlit climb"]) {
    assert.match(library, new RegExp(title));
  }
});

test("uses native WAV playback and provides a visible recovery control", async () => {
  const source = await readFile(new URL("../app/scale-trainer.tsx", import.meta.url), "utf8");

  assert.match(source, /type: "audio\/wav"/);
  assert.match(source, /await player\.play\(\)/);
  assert.match(source, /writeWaveString\(view, 0, "RIFF"\)/);
  assert.match(source, /setAudioStatus\("blocked"\)/);
  assert.match(source, /playSoundCheck/);
  assert.match(source, /min="0\.05"/);
  assert.doesNotMatch(source, /new AudioContext/);
});

test("server-renders the sectioned Fretwise expansion", async () => {
  const routes = [
    ["/learn", "Learn with a musical goal", "Choose today"],
    ["/train", "Train the moment that matters", "Chord-change targeting"],
    ["/chords", "Explore harmony by sound", "Chord playground"],
    ["/band", "Build a simple backing band", "Set the groove"],
    ["/songs", "Keep the songs you are learning", "Local song notebook"],
    ["/review", "Record, notice, adjust", "Local record and review"],
  ];

  for (const [path, routeTitle, defaultModule] of routes) {
    const response = await render(path);
    assert.equal(response.status, 200, `${path} should render`);
    const html = await response.text();
    assert.match(html, new RegExp(routeTitle, "i"));
    assert.match(html, new RegExp(defaultModule, "i"));
    for (const navLabel of ["Explore", "Learn", "Train", "Chords", "Band", "Songs", "Review"]) assert.match(html, new RegExp(`>${navLabel}<`, "i"));
  }
});

test("includes the local-first learning, training, harmony, and review tools", async () => {
  const source = await readFile(new URL("../app/learning-workspace.tsx", import.meta.url), "utf8");

  for (const marker of [
    "Guided paths", "Blues", "Rock", "Bluegrass", "Country", "CAGED explorer", "Position trainer", "Transpose a progression",
    "Mode and color explorer", "Dorian", "Mixolydian", "Chord-change targeting", "Tension map", "Mini transcription trainer",
    "Phrase builder", "Rhythm companion", "Single-note pitch coach", "Chord playground", "Voice-leading view", "Backing-band loop",
    "Technique tracker", "Local song notebook", "Local record and review", "Why this works",
  ]) assert.match(source, new RegExp(marker, "i"));

  for (const browserCapability of ["localStorage", "indexedDB", "MediaRecorder", "getUserMedia", "autoCorrelate"]) assert.match(source, new RegExp(browserCapability));
  assert.match(source, /one clean note at a time/i);
  assert.match(source, /not chord or polyphonic recognition/i);
  assert.match(source, /not a studio band/i);
  assert.match(source, /No song content/i);
  assert.doesNotMatch(source, /fetch\s*\(/);
});

test("Chord Lab covers practical formulas, voicings, extensions, and alterations", async () => {
  const source = await readFile(new URL("../app/learning-workspace.tsx", import.meta.url), "utf8");

  for (const chordType of ["Major", "Minor", "Diminished", "Augmented", "Suspended 2", "Suspended 4", "Major 7", "Dominant 7", "Minor 7", "Half-diminished", "Fully diminished 7", "Add 9", "Dominant 9", "Dominant 11", "Dominant 13", "Dominant 7 ♭5", "Dominant 7 ♯5", "Dominant 7 ♭9", "Dominant 7 ♯9", "Dominant 7 ♯11", "Dominant 7 ♭13"]) {
    assert.match(source, new RegExp(chordType));
  }
  for (const concept of ["Formula", "Voicing", "Role", "Diatonic", "Borrowed", "Outside color", "Chord degree", "Hear voicing"]) assert.match(source, new RegExp(concept, "i"));
});

test("the built app serves its scripts and handles local preview requests", async () => {
  const page = await render("/learn/");
  const html = await page.text();
  const script = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
  assert.ok(script, "the practice page must load a browser script");
  const asset = await render(script);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("content-type"), /javascript/);
  const origin = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(origin, { method: "HEAD" })).status, 200);
  assert.equal((await fetch(origin, { method: "POST" })).status, 405);
  assert.equal((await fetch(origin, { headers: { origin: "https://example.org" } })).status, 403);
  assert.equal((await render("/unknown-practice-page/")).status, 404);
});
