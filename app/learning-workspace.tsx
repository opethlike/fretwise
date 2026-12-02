"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { FretwiseHeader } from "./fretwise-header";
import {
  CAGED_SHAPES,
  NOTES,
  POSITION_RANGES,
  STRING_TUNING,
  STYLE_PATHS,
  chordIntervals,
  chordName,
  guidedSteps,
  noteName,
  type PracticeChord,
  type StyleKey,
} from "./learning-data";

type WorkspaceSection = "learn" | "train" | "chords" | "band" | "songs" | "review";
type LearnModule = "paths" | "caged" | "positions" | "modes" | "transpose";
type TrainModule = "targets" | "tension" | "ear" | "transcribe" | "phrases" | "rhythm" | "pitch";
type ReviewModule = "record" | "technique";
type MicStatus = "idle" | "requesting" | "listening" | "blocked" | "unsupported";

type SongEntry = {
  id: string;
  title: string;
  keyName: string;
  progression: string;
  notes: string;
  updatedAt: number;
};

type StoredRecording = {
  id: string;
  blob: Blob;
  createdAt: number;
  reflection: string;
  context: string;
};

type RecordingView = StoredRecording & { url: string };

const SECTION_COPY: Record<WorkspaceSection, { eyebrow: string; title: string; description: string; status: string }> = {
  learn: { eyebrow: "Build a path", title: "Learn with a musical goal", description: "Short guided sessions connect chord shapes, scale positions, and real progressions without streak pressure.", status: "Plans stay on this device" },
  train: { eyebrow: "Turn knowledge into instinct", title: "Train the moment that matters", description: "Hear a change, find the note, shape a phrase, and keep time inside a focused drill.", status: "Audio tools run locally" },
  chords: { eyebrow: "Formula → voicing → function", title: "Explore harmony by sound", description: "Start inside a key, then reshape, extend, alter, and compare chords without losing sight of the fretboard or musical context.", status: "Harmony playground" },
  band: { eyebrow: "A loop that follows you", title: "Build a simple backing band", description: "Choose a key, style, tempo, and progression, then rehearse against a locally generated rhythm section.", status: "Synthesized locally" },
  songs: { eyebrow: "Your working repertoire", title: "Keep the songs you are learning", description: "Save keys, number-system progressions, and practice notes—without tabs, lyrics, or an account.", status: "Song notes stay local" },
  review: { eyebrow: "Listen back with purpose", title: "Record, notice, adjust", description: "Capture a short take, keep only what helps, and attach one useful reflection to the practice context.", status: "Recordings stay on this device" },
};

const LEARN_MODULES: { key: LearnModule; label: string; note: string }[] = [
  { key: "paths", label: "Guided paths", note: "Goal-based sessions" },
  { key: "caged", label: "CAGED", note: "Shapes into scales" },
  { key: "positions", label: "Positions", note: "One neck area" },
  { key: "modes", label: "Modes + color", note: "Compare changed degrees" },
  { key: "transpose", label: "Transpose", note: "Move the exercise" },
];

const TRAIN_MODULES: { key: TrainModule; label: string; note: string }[] = [
  { key: "targets", label: "Chord targets", note: "Land on changes" },
  { key: "tension", label: "Tension map", note: "Color and resolution" },
  { key: "ear", label: "Ear + fretboard", note: "Find notes and degrees" },
  { key: "transcribe", label: "Mini transcription", note: "Hear, then find it" },
  { key: "phrases", label: "Phrase builder", note: "Constrain the idea" },
  { key: "rhythm", label: "Rhythm", note: "Groove with shapes" },
  { key: "pitch", label: "Pitch coach", note: "Single-note mic" },
];

const REVIEW_MODULES: { key: ReviewModule; label: string; note: string }[] = [
  { key: "record", label: "Record + reflect", note: "Keep useful takes" },
  { key: "technique", label: "Technique notes", note: "Focused local progress" },
];

type LabQualityKey = "major" | "minor" | "dim" | "aug" | "sus2" | "sus4" | "maj7" | "dom7" | "min7" | "halfDim" | "dim7" | "add9" | "nine" | "eleven" | "thirteen" | "sevenFlat5" | "sevenSharp5" | "sevenFlat9" | "sevenSharp9" | "sevenSharp11" | "sevenFlat13";

type LabQuality = {
  key: LabQualityKey;
  name: string;
  short: string;
  category: "Triads" | "Sevenths" | "Extensions" | "Alterations";
  intervals: number[];
  degrees: string[];
  rootString: 5 | 6;
  voicing: (number | "x")[];
  color: string;
};

type ScaleHome = {
  name: string;
  intervals: number[];
  degrees: string[];
  romans: string[];
  qualities: LabQualityKey[];
};

const CHORD_LAB_SCALES: Record<string, ScaleHome> = {
  major: { name: "Major", intervals: [0, 2, 4, 5, 7, 9, 11], degrees: ["1", "2", "3", "4", "5", "6", "7"], romans: ["I", "ii", "iii", "IV", "V", "vi", "vii°"], qualities: ["major", "minor", "minor", "major", "major", "minor", "dim"] },
  naturalMinor: { name: "Natural minor", intervals: [0, 2, 3, 5, 7, 8, 10], degrees: ["1", "2", "♭3", "4", "5", "♭6", "♭7"], romans: ["i", "ii°", "♭III", "iv", "v", "♭VI", "♭VII"], qualities: ["minor", "dim", "major", "minor", "minor", "major", "major"] },
  dorian: { name: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10], degrees: ["1", "2", "♭3", "4", "5", "6", "♭7"], romans: ["i", "ii", "♭III", "IV", "v", "vi°", "♭VII"], qualities: ["minor", "minor", "major", "major", "minor", "dim", "major"] },
  mixolydian: { name: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10], degrees: ["1", "2", "3", "4", "5", "6", "♭7"], romans: ["I", "ii", "iii°", "IV", "v", "vi", "♭VII"], qualities: ["major", "minor", "dim", "major", "minor", "minor", "major"] },
  harmonicMinor: { name: "Harmonic minor", intervals: [0, 2, 3, 5, 7, 8, 11], degrees: ["1", "2", "♭3", "4", "5", "♭6", "7"], romans: ["i", "ii°", "♭III+", "iv", "V", "♭VI", "vii°"], qualities: ["minor", "dim", "aug", "minor", "major", "major", "dim"] },
};

const CHORD_LAB_QUALITIES: LabQuality[] = [
  { key: "major", name: "Major", short: "maj", category: "Triads", intervals: [0, 4, 7], degrees: ["1", "3", "5"], rootString: 6, voicing: [0, 2, 2, 1, 0, 0], color: "Stable and bright" },
  { key: "minor", name: "Minor", short: "m", category: "Triads", intervals: [0, 3, 7], degrees: ["1", "♭3", "5"], rootString: 6, voicing: [0, 2, 2, 0, 0, 0], color: "Dark and direct" },
  { key: "dim", name: "Diminished", short: "°", category: "Triads", intervals: [0, 3, 6], degrees: ["1", "♭3", "♭5"], rootString: 5, voicing: ["x", 0, 1, "x", 1, "x"], color: "Unstable and pulling" },
  { key: "aug", name: "Augmented", short: "+", category: "Triads", intervals: [0, 4, 8], degrees: ["1", "3", "♯5"], rootString: 6, voicing: [0, 3, 2, 1, 1, 0], color: "Floating and unresolved" },
  { key: "sus2", name: "Suspended 2", short: "sus2", category: "Triads", intervals: [0, 2, 7], degrees: ["1", "2", "5"], rootString: 5, voicing: ["x", 0, 2, 2, 0, 0], color: "Open and neutral" },
  { key: "sus4", name: "Suspended 4", short: "sus4", category: "Triads", intervals: [0, 5, 7], degrees: ["1", "4", "5"], rootString: 6, voicing: [0, 2, 2, 2, 0, 0], color: "Held tension toward 3" },
  { key: "maj7", name: "Major 7", short: "maj7", category: "Sevenths", intervals: [0, 4, 7, 11], degrees: ["1", "3", "5", "7"], rootString: 6, voicing: [0, "x", 1, 1, 0, "x"], color: "Warm and spacious" },
  { key: "dom7", name: "Dominant 7", short: "7", category: "Sevenths", intervals: [0, 4, 7, 10], degrees: ["1", "3", "5", "♭7"], rootString: 6, voicing: [0, 2, 0, 1, 0, 0], color: "Forward-driving tension" },
  { key: "min7", name: "Minor 7", short: "m7", category: "Sevenths", intervals: [0, 3, 7, 10], degrees: ["1", "♭3", "5", "♭7"], rootString: 6, voicing: [0, 2, 0, 0, 0, 0], color: "Smooth minor color" },
  { key: "halfDim", name: "Half-diminished", short: "m7♭5", category: "Sevenths", intervals: [0, 3, 6, 10], degrees: ["1", "♭3", "♭5", "♭7"], rootString: 5, voicing: ["x", 0, 1, 0, 1, "x"], color: "Minor tension with motion" },
  { key: "dim7", name: "Fully diminished 7", short: "°7", category: "Sevenths", intervals: [0, 3, 6, 9], degrees: ["1", "♭3", "♭5", "𝄫7"], rootString: 5, voicing: ["x", 0, 1, -1, 1, "x"], color: "Symmetrical, urgent tension" },
  { key: "add9", name: "Add 9", short: "add9", category: "Extensions", intervals: [0, 4, 7, 14], degrees: ["1", "3", "5", "9"], rootString: 6, voicing: [0, 2, 2, 1, 0, 2], color: "Clear major with shimmer" },
  { key: "nine", name: "Dominant 9", short: "9", category: "Extensions", intervals: [0, 4, 7, 10, 14], degrees: ["1", "3", "5", "♭7", "9"], rootString: 5, voicing: ["x", 0, -1, 0, 0, 0], color: "Funky dominant breadth" },
  { key: "eleven", name: "Dominant 11", short: "11", category: "Extensions", intervals: [0, 4, 7, 10, 14, 17], degrees: ["1", "3", "5", "♭7", "9", "11"], rootString: 6, voicing: [0, 0, 0, 1, 0, 0], color: "Suspended dominant space" },
  { key: "thirteen", name: "Dominant 13", short: "13", category: "Extensions", intervals: [0, 4, 7, 10, 14, 21], degrees: ["1", "3", "5", "♭7", "9", "13"], rootString: 6, voicing: [0, "x", 0, 1, 2, 2], color: "Rich dominant color" },
  { key: "sevenFlat5", name: "Dominant 7 ♭5", short: "7♭5", category: "Alterations", intervals: [0, 4, 6, 10], degrees: ["1", "3", "♭5", "♭7"], rootString: 5, voicing: ["x", 0, 1, 0, 2, "x"], color: "Lean, unsettled dominant" },
  { key: "sevenSharp5", name: "Dominant 7 ♯5", short: "7♯5", category: "Alterations", intervals: [0, 4, 8, 10], degrees: ["1", "3", "♯5", "♭7"], rootString: 5, voicing: ["x", 0, 3, 0, 2, "x"], color: "Rising, dramatic dominant" },
  { key: "sevenFlat9", name: "Dominant 7 ♭9", short: "7♭9", category: "Alterations", intervals: [0, 4, 7, 10, 13], degrees: ["1", "3", "5", "♭7", "♭9"], rootString: 5, voicing: ["x", 0, 2, 3, 2, 3], color: "Dark dominant pull" },
  { key: "sevenSharp9", name: "Dominant 7 ♯9", short: "7♯9", category: "Alterations", intervals: [0, 4, 7, 10, 15], degrees: ["1", "3", "5", "♭7", "♯9"], rootString: 5, voicing: ["x", 0, -1, 0, 1, "x"], color: "Blues-rock bite" },
  { key: "sevenSharp11", name: "Dominant 7 ♯11", short: "7♯11", category: "Alterations", intervals: [0, 4, 7, 10, 14, 18], degrees: ["1", "3", "5", "♭7", "9", "♯11"], rootString: 5, voicing: ["x", 0, 1, 0, 2, "x"], color: "Bright altered tension" },
  { key: "sevenFlat13", name: "Dominant 7 ♭13", short: "7♭13", category: "Alterations", intervals: [0, 4, 7, 10, 14, 20], degrees: ["1", "3", "5", "♭7", "9", "♭13"], rootString: 5, voicing: ["x", 0, 3, 0, 2, 1], color: "Dark upper color" },
];

function WhyThisWorks({ children }: { children: ReactNode }) {
  return <details className="why-disclosure"><summary>Why this works</summary><p>{children}</p></details>;
}

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return AudioContextConstructor ? new AudioContextConstructor() : null;
}

function playMidiNotes(midis: number[], duration = 0.55, stagger = 0) {
  const context = getAudioContext();
  if (!context) return false;
  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, context.currentTime);
  master.gain.exponentialRampToValueAtTime(0.18 / Math.max(1, Math.sqrt(midis.length)), context.currentTime + 0.012);
  master.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
  master.connect(context.destination);

  midis.forEach((midi, index) => {
    const oscillator = context.createOscillator();
    oscillator.type = "triangle";
    oscillator.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    oscillator.connect(master);
    oscillator.start(context.currentTime + index * stagger);
    oscillator.stop(context.currentTime + duration);
  });
  window.setTimeout(() => void context.close(), (duration + midis.length * stagger + 0.1) * 1000);
  return true;
}

function playPracticeChord(root: number, chord: PracticeChord) {
  const chordRoot = (root + chord.offset) % 12;
  const baseMidi = 48 + chordRoot;
  return playMidiNotes(chordIntervals(chord.quality).map((interval) => baseMidi + interval), 0.75, 0.035);
}

function playMelody(midis: number[], beatSeconds = 0.34) {
  const context = getAudioContext();
  if (!context) return false;
  const master = context.createGain();
  master.gain.value = 0.15;
  master.connect(context.destination);
  midis.forEach((midi, index) => {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const start = context.currentTime + index * beatSeconds;
    oscillator.type = "triangle";
    oscillator.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(0.8, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + beatSeconds * 0.82);
    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(start + beatSeconds * 0.84);
  });
  window.setTimeout(() => void context.close(), (midis.length * beatSeconds + 0.2) * 1000);
  return true;
}

function MiniFretboard({
  root,
  intervals,
  startFret,
  endFret,
  chordPitches = [],
  targetPitch = null,
  showLabels = true,
  labelsByPitch,
  onPick,
}: {
  root: number;
  intervals: number[];
  startFret: number;
  endFret: number;
  chordPitches?: number[];
  targetPitch?: number | null;
  showLabels?: boolean;
  labelsByPitch?: Record<number, string>;
  onPick?: (pitch: number, midi: number, label: string) => void;
}) {
  const frets = Array.from({ length: endFret - startFret + 1 }, (_, index) => startFret + index);
  const scalePitches = intervals.map((interval) => (root + interval) % 12);
  const style = { "--workspace-frets": frets.length } as CSSProperties;

  return (
    <div className="mini-neck-scroll" aria-label={`Fretboard from fret ${startFret} to ${endFret}`}>
      <div className="mini-neck" style={style}>
        <div className="mini-fret-row"><span />{frets.map((fret) => <span key={fret}>{fret}</span>)}</div>
        {STRING_TUNING.map((string, stringIndex) => (
          <div className="mini-string-row" key={`${string.label}-${stringIndex}`}>
            <span className="mini-string-name">{string.label}</span>
            {frets.map((fret) => {
              const midi = string.midi + fret;
              const pitch = midi % 12;
              const inScale = scalePitches.includes(pitch);
              const inChord = chordPitches.includes(pitch);
              const isTarget = targetPitch === pitch;
              const className = ["mini-fret", inScale ? "scale" : "", inChord ? "chord" : "", isTarget ? "target" : ""].filter(Boolean).join(" ");
              const label = `${noteName(pitch)} on ${string.label} string, fret ${fret}`;
              return (
                <button key={fret} className={className} onClick={() => onPick?.(pitch, midi, label)} aria-label={label} type="button">
                  <span>{showLabels && (inScale || inChord || isTarget) ? labelsByPitch?.[pitch] ?? noteName(pitch) : ""}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function WorkspaceFrame({ section, children, modules, activeModule, onModuleChange }: {
  section: WorkspaceSection;
  children: ReactNode;
  modules?: { key: string; label: string; note: string }[];
  activeModule?: string;
  onModuleChange?: (module: string) => void;
}) {
  const copy = SECTION_COPY[section];
  return (
    <main className="learning-app">
      <FretwiseHeader active={section} status={copy.status} />
      <div className="learning-route">
        <header className="learning-hero">
          <div><p className="kicker">{copy.eyebrow}</p><h1>{copy.title}</h1><p>{copy.description}</p></div>
          <Link href="/" className="back-to-explore">Reference workspace <span>↗</span></Link>
        </header>
        {modules && activeModule && onModuleChange ? (
          <nav className="module-nav" aria-label={`${section} modules`}>
            {modules.map((module) => (
              <button type="button" key={module.key} className={activeModule === module.key ? "active" : ""} onClick={() => onModuleChange(module.key)}>
                <strong>{module.label}</strong><span>{module.note}</span>
              </button>
            ))}
          </nav>
        ) : null}
        <div className="module-stage">{children}</div>
      </div>
    </main>
  );
}

function GuidedPaths() {
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [minutes, setMinutes] = useState(20);
  const [completed, setCompleted] = useState<number[]>([]);
  const style = STYLE_PATHS[styleKey];
  const steps = guidedSteps(style, minutes);

  const [restored, setRestored] = useState(false);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = JSON.parse(localStorage.getItem("fretwise-guided-path") ?? "null");
        if (saved && Object.hasOwn(STYLE_PATHS, saved.styleKey) && [10, 20, 30].includes(saved.minutes)) {
          const key = saved.styleKey as StyleKey;
          setStyleKey(key);
          setMinutes(saved.minutes);
          const count = guidedSteps(STYLE_PATHS[key], saved.minutes).length;
          if (Array.isArray(saved.completed)) {
            setCompleted(Array.from({ length: count }, (_, i) => i).filter((i) => saved.completed.includes(i)));
          }
        }
      } catch { /* Start a fresh plan when storage is unavailable. */ }
      setRestored(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!restored) return;
    try { localStorage.setItem("fretwise-guided-path", JSON.stringify({ styleKey, minutes, completed })); } catch { /* Practice works without storage. */ }
  }, [restored, styleKey, minutes, completed]);

  return (
    <section className="module-flow" aria-labelledby="guided-title">
      <div className="module-heading"><div><p className="kicker">Flexible by design</p><h2 id="guided-title">Choose today&apos;s musical goal</h2><p>A short session still counts. Pick a sound, choose the time you actually have, and finish with one musical result.</p></div><span className="privacy-chip">Local preference</span></div>
      <div className="style-grid">
        {(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => {
          const path = STYLE_PATHS[key];
          return <button type="button" key={key} aria-pressed={styleKey === key} className={styleKey === key ? "active" : ""} onClick={() => { setStyleKey(key); setCompleted([]); }}><span>{path.color}</span><strong>{path.name}</strong><p>{path.promise}</p></button>;
        })}
      </div>
      <div className="path-controls">
        <div><span className="field-label">Session length</span><div className="choice-row">{[10, 20, 30].map((value) => <button type="button" key={value} aria-pressed={minutes === value} className={minutes === value ? "active" : ""} onClick={() => { setMinutes(value); setCompleted([]); }}>{value} min</button>)}</div></div>
        <div className="path-key"><span>Home key</span><strong>{noteName(style.defaultRoot)}</strong><small>{style.scaleName}</small></div>
      </div>
      <WhyThisWorks>{style.scaleName} gives you the notes that define this style. {style.focus}</WhyThisWorks>
      <div className="session-plan">
        <div className="session-plan-head"><div><span>{style.name} path</span><strong>{minutes}-minute session</strong></div><small>{completed.length} of {steps.length} complete</small></div>
        {steps.map((step, index) => (
          <button type="button" key={step.title} aria-pressed={completed.includes(index)} className={`session-step ${completed.includes(index) ? "complete" : ""}`} onClick={() => setCompleted((items) => items.includes(index) ? items.filter((item) => item !== index) : [...items, index])}>
            <span className="step-check">{completed.includes(index) ? "✓" : index + 1}</span><span><strong>{step.title}</strong><small>{step.detail}</small></span><em>{step.minutes}m</em>
          </button>
        ))}
      </div>
    </section>
  );
}

function CagedExplorer() {
  const [shapeIndex, setShapeIndex] = useState(3);
  const [root, setRoot] = useState(7);
  const shape = CAGED_SHAPES[shapeIndex];
  const rangeShift = ((root - 7 + 12) % 12);
  const startFret = Math.min(15, shape.range[0] + rangeShift);
  return (
    <section className="module-flow" aria-labelledby="caged-title">
      <div className="module-heading"><div><p className="kicker">Chord map → scale map</p><h2 id="caged-title">CAGED explorer</h2><p>Start from a movable chord you recognize, then see the nearby major-pentatonic area as one connected picture.</p></div></div>
      <div className="inline-controls"><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><div><span className="field-label">Shape</span><div className="choice-row compact">{CAGED_SHAPES.map((item, index) => <button type="button" key={item.name} className={shapeIndex === index ? "active" : ""} onClick={() => setShapeIndex(index)}>{item.name[0]}</button>)}</div></div></div>
      <div className="shape-callout"><div><span>{shape.name}</span><strong>{noteName(root)} major · {shape.roots}</strong><p>{shape.anchor}. {shape.lesson}</p></div><em>{shape.scale}</em></div>
      <WhyThisWorks>The chord shape marks stable root, 3rd, and 5th locations. The connected scale position adds safe passing notes around those landing points.</WhyThisWorks>
      <MiniFretboard root={root} intervals={[0, 2, 4, 7, 9]} startFret={startFret} endFret={startFret + 4} chordPitches={[root, (root + 4) % 12, (root + 7) % 12]} />
      <div className="legend-row"><span><i className="legend-dot chord" />Chord tone</span><span><i className="legend-dot scale" />Scale tone</span></div>
    </section>
  );
}

function PositionTrainer() {
  const [position, setPosition] = useState(1);
  const [root, setRoot] = useState(9);
  const [scaleType, setScaleType] = useState<"minor" | "major">("minor");
  const intervals = scaleType === "minor" ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  const range = POSITION_RANGES[position - 1];
  return (
    <section className="module-flow" aria-labelledby="position-title">
      <div className="module-heading"><div><p className="kicker">One area at a time</p><h2 id="position-title">Position trainer</h2><p>Own one compact neck area, then use the overlap frets to step into the adjacent shape.</p></div></div>
      <div className="inline-controls three"><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Sound</span><select value={scaleType} onChange={(event) => setScaleType(event.target.value as "minor" | "major")}><option value="minor">Minor pentatonic</option><option value="major">Major pentatonic</option></select></label><label><span>Position</span><select value={position} onChange={(event) => setPosition(Number(event.target.value))}>{POSITION_RANGES.map((_, index) => <option key={index} value={index + 1}>Position {index + 1}</option>)}</select></label></div>
      <MiniFretboard root={root} intervals={intervals} startFret={range[0]} endFret={range[1]} />
      <div className="position-connect"><button type="button" disabled={position === 1} onClick={() => setPosition((value) => Math.max(1, value - 1))}>← Position {Math.max(1, position - 1)}</button><p>Play up this area, slide through one shared note, and return through the neighboring area.</p><button type="button" disabled={position === 5} onClick={() => setPosition((value) => Math.min(5, value + 1))}>Position {Math.min(5, position + 1)} →</button></div>
      <WhyThisWorks>Adjacent positions share notes. Treating one shared note as a doorway keeps the neck connected without asking you to memorize a brand-new scale.</WhyThisWorks>
    </section>
  );
}

function TransposeWorkflow() {
  const [styleKey, setStyleKey] = useState<StyleKey>("country");
  const [fromRoot, setFromRoot] = useState(7);
  const [toRoot, setToRoot] = useState(9);
  const style = STYLE_PATHS[styleKey];
  return (
    <section className="module-flow" aria-labelledby="transpose-title">
      <div className="module-heading"><div><p className="kicker">Keep the numbers, move the sound</p><h2 id="transpose-title">Transpose a progression</h2><p>Move the same progression and exercise to a new key without changing its musical function.</p></div></div>
      <div className="inline-controls three"><label><span>Exercise</span><select value={styleKey} onChange={(event) => setStyleKey(event.target.value as StyleKey)}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>From</span><select value={fromRoot} onChange={(event) => setFromRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>To</span><select value={toRoot} onChange={(event) => setToRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label></div>
      <div className="transpose-board"><div><span>Number system</span><strong>{style.progression.map((chord) => chord.roman).join(" · ")}</strong></div><div><span>In {noteName(fromRoot)}</span><strong>{style.progression.map((chord) => chordName(fromRoot, chord)).join(" · ")}</strong></div><div className="destination"><span>Moved to {noteName(toRoot)}</span><strong>{style.progression.map((chord) => chordName(toRoot, chord)).join(" · ")}</strong></div></div>
      <div className="transfer-note"><strong>Keep the exercise:</strong><p>{style.focus} Start your fretboard search from the new {noteName(toRoot)} root.</p></div>
    </section>
  );
}

const MODE_COLORS = {
  ionian: { name: "Major / Ionian", intervals: [0, 2, 4, 5, 7, 9, 11], degrees: ["1", "2", "3", "4", "5", "6", "7"], changed: "Reference sound", character: "Centered, bright, and resolved. The natural 3 and 7 make the major-key pull clear." },
  dorian: { name: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10], degrees: ["1", "2", "♭3", "4", "5", "6", "♭7"], changed: "♭3 · ♭7", character: "Minor, but lifted. The natural 6 separates Dorian from ordinary natural minor." },
  mixolydian: { name: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10], degrees: ["1", "2", "3", "4", "5", "6", "♭7"], changed: "♭7", character: "Major with a loose, bluesy edge. The flat 7 supports dominant chords without demanding immediate resolution." },
} as const;

type ModeColorKey = keyof typeof MODE_COLORS;

function ModeColorExplorer() {
  const [root, setRoot] = useState(2);
  const [modeKey, setModeKey] = useState<ModeColorKey>("dorian");
  const mode = MODE_COLORS[modeKey];
  const labels = Object.fromEntries(mode.intervals.map((interval, index) => [(root + interval) % 12, mode.degrees[index]]));
  return (
    <section className="module-flow" aria-labelledby="mode-color-title">
      <div className="module-heading"><div><p className="kicker">Same root, different gravity</p><h2 id="mode-color-title">Mode and color explorer</h2><p>Keep one tonal center while you compare the degree changes that give Ionian, Dorian, and Mixolydian their character.</p></div><span className="privacy-chip">Local audio</span></div>
      <div className="inline-controls two"><label><span>Root</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><div><span className="field-label">Mode</span><div className="choice-row">{(Object.keys(MODE_COLORS) as ModeColorKey[]).map((key) => <button type="button" key={key} className={modeKey === key ? "active" : ""} onClick={() => setModeKey(key)}>{MODE_COLORS[key].name}</button>)}</div></div></div>
      <div className="mode-color-card"><div><span>Compared with major</span><strong>{mode.changed}</strong></div><p>{mode.character}</p><button type="button" className="primary-action" onClick={() => playMidiNotes([...mode.intervals.map((interval) => 60 + root + interval), 72 + root], 1.25, 0.13)}>▶ Hear {noteName(root)} {mode.name}</button></div>
      <div className="scale-degree-ribbon">{mode.intervals.map((interval, index) => <div key={mode.degrees[index]} className={![0, 2, 4, 5, 7, 9, 11].includes(interval) ? "changed" : ""}><span>{mode.degrees[index]}</span><strong>{noteName(root + interval)}</strong></div>)}</div>
      <MiniFretboard root={root} intervals={[...mode.intervals]} startFret={3} endFret={9} labelsByPitch={labels} />
      <WhyThisWorks>{modeKey === "ionian" ? "Ionian is the major-scale reference. Its 3rd tells your ear major; its 7th pulls upward into the root." : modeKey === "dorian" ? "The flat 3 establishes minor, while the natural 6 supplies the hopeful Dorian color. Emphasize both so it does not sound like ordinary minor." : "The major 3 keeps the sound bright, while the flat 7 relaxes the major scale into a dominant, roots-oriented color."}</WhyThisWorks>
    </section>
  );
}

function LearnSection() {
  const [module, setModule] = useState<LearnModule>("paths");
  return <WorkspaceFrame section="learn" modules={LEARN_MODULES} activeModule={module} onModuleChange={(value) => setModule(value as LearnModule)}>{module === "paths" ? <GuidedPaths /> : module === "caged" ? <CagedExplorer /> : module === "positions" ? <PositionTrainer /> : module === "modes" ? <ModeColorExplorer /> : <TransposeWorkflow />}</WorkspaceFrame>;
}

function buildLabVoicing(root: number, quality: LabQuality) {
  let rootFret = quality.rootString === 6 ? ((root - 4 + 11) % 12) + 1 : ((root - 9 + 11) % 12) + 1;
  if (quality.voicing.some((offset) => typeof offset === "number" && offset < 0) && rootFret < 2) rootFret += 12;
  return {
    rootFret,
    frets: quality.voicing.map((offset) => offset === "x" ? offset : rootFret + offset),
    label: `Root-${quality.rootString} movable shape · ${rootFret}${rootFret === 1 ? "st" : rootFret === 2 ? "nd" : rootFret === 3 ? "rd" : "th"} fret`,
  };
}

function playLabVoicing(frets: (number | "x")[]) {
  const lowToHighMidi = [40, 45, 50, 55, 59, 64];
  return playMidiNotes(frets.flatMap((fret, index) => fret === "x" ? [] : [lowToHighMidi[index] + fret]), 0.9, 0.035);
}

function LabChordDiagram({ frets }: { frets: (number | "x")[] }) {
  const played = frets.filter((fret): fret is number => typeof fret === "number");
  const base = Math.max(1, Math.min(...played));
  return (
    <div className="lab-chord-diagram" aria-label={`Chord voicing low E to high e: ${frets.join(" ")}`}>
      <div className="lab-string-markers">{frets.map((fret, index) => <span key={index}>{fret === "x" ? "×" : ""}</span>)}</div>
      <div className="lab-chord-neck">{base > 1 ? <span className="lab-base-fret">{base}fr</span> : null}{frets.map((fret, stringIndex) => typeof fret === "number" ? <i key={stringIndex} style={{ left: `${stringIndex * 20}%`, top: `${(fret - base + 0.5) * 25}%` }} /> : null)}</div>
      <div className="lab-string-labels">{["E", "A", "D", "G", "B", "e"].map((string, index) => <span key={`${string}-${index}`}>{string}</span>)}</div>
    </div>
  );
}

function harmonicRole(degreeIndex: number) {
  if ([0, 2, 5].includes(degreeIndex)) return "Tonic family · can sound settled or extend home";
  if ([1, 3].includes(degreeIndex)) return "Predominant family · prepares movement toward the V chord";
  return "Dominant family · creates motion back toward the tonal center";
}

function ChordPlayground() {
  const [root, setRoot] = useState(0);
  const [scaleKey, setScaleKey] = useState("major");
  const [degreeIndex, setDegreeIndex] = useState(0);
  const [qualityKey, setQualityKey] = useState<LabQualityKey>("major");
  const [category, setCategory] = useState<LabQuality["category"]>("Triads");
  const scale = CHORD_LAB_SCALES[scaleKey];
  const chordRoot = (root + scale.intervals[degreeIndex]) % 12;
  const quality = CHORD_LAB_QUALITIES.find((item) => item.key === qualityKey) ?? CHORD_LAB_QUALITIES[0];
  const chordPitches = [...new Set(quality.intervals.map((interval) => (chordRoot + interval) % 12))];
  const scalePitches = scale.intervals.map((interval) => (root + interval) % 12);
  const parallelScale = scale.intervals.includes(4) ? CHORD_LAB_SCALES.naturalMinor : CHORD_LAB_SCALES.major;
  const parallelPitches = parallelScale.intervals.map((interval) => (root + interval) % 12);
  const classification = chordPitches.every((pitch) => scalePitches.includes(pitch)) ? "Diatonic" : chordPitches.every((pitch) => parallelPitches.includes(pitch)) ? "Borrowed" : "Outside color";
  const voicing = buildLabVoicing(chordRoot, quality);
  const labelsByPitch = Object.fromEntries(quality.intervals.map((interval, index) => [(chordRoot + interval) % 12, quality.degrees[index]]));
  const chordLabel = `${noteName(chordRoot)}${quality.short}`;

  function chooseDiatonic(index: number) {
    setDegreeIndex(index);
    const nextQuality = scale.qualities[index];
    setQualityKey(nextQuality);
    setCategory(CHORD_LAB_QUALITIES.find((item) => item.key === nextQuality)?.category ?? "Triads");
  }

  return (
    <section className="module-flow" aria-labelledby="chord-lab-title">
      <div className="module-heading"><div><p className="kicker">Start in the key, then bend the rules</p><h2 id="chord-lab-title">Chord playground</h2><p>Hear naturally occurring chords first, then change the formula and compare what happens to the sound, fretboard, and harmonic role.</p></div><span className="privacy-chip">Local audio</span></div>
      <div className="inline-controls three"><label><span>Home key</span><select value={root} onChange={(event) => { setRoot(Number(event.target.value)); setDegreeIndex(0); }}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Scale / mode</span><select value={scaleKey} onChange={(event) => { setScaleKey(event.target.value); setDegreeIndex(0); setQualityKey(CHORD_LAB_SCALES[event.target.value].qualities[0]); }}>{Object.entries(CHORD_LAB_SCALES).map(([key, item]) => <option key={key} value={key}>{item.name}</option>)}</select></label><div className="lab-home"><span>Home base</span><strong>{noteName(root)} {scale.name}</strong></div></div>
      <div className="scale-degree-ribbon" aria-label={`${noteName(root)} ${scale.name} degrees`}>{scale.intervals.map((interval, index) => { const pitch = (root + interval) % 12; return <button type="button" key={scale.degrees[index]} className={`${degreeIndex === index ? "active" : ""} ${chordPitches.includes(pitch) ? "chord" : ""}`} onClick={() => chooseDiatonic(index)}><span>{scale.degrees[index]}</span><strong>{noteName(pitch)}</strong></button>; })}</div>
      <WhyThisWorks>The scale is the home palette. Its degrees show each note&apos;s job; stacking every other scale note produces the naturally occurring chord on each degree.</WhyThisWorks>
      <div className="diatonic-palette"><div className="subsection-title"><span>Naturally occurring first</span><strong>Chords inside {noteName(root)} {scale.name}</strong></div>{scale.romans.map((roman, index) => { const item = CHORD_LAB_QUALITIES.find((candidate) => candidate.key === scale.qualities[index]) ?? CHORD_LAB_QUALITIES[0]; return <button type="button" key={`${roman}-${index}`} className={degreeIndex === index && qualityKey === item.key ? "active" : ""} onClick={() => chooseDiatonic(index)}><span>{roman}</span><strong>{noteName(root + scale.intervals[index])}{item.short}</strong><small>{item.name}</small></button>; })}</div>
      <div className="quality-browser"><div className="category-tabs">{(["Triads", "Sevenths", "Extensions", "Alterations"] as const).map((item) => <button type="button" key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}</div><div className="quality-grid">{CHORD_LAB_QUALITIES.filter((item) => item.category === category).map((item) => <button type="button" key={item.key} className={qualityKey === item.key ? "active" : ""} onClick={() => setQualityKey(item.key)}><strong>{item.name}</strong><span>{item.degrees.join(" · ")}</span><small>{item.color}</small></button>)}</div></div>
      <div className="chord-result-head"><div><span>Selected sound</span><strong>{chordLabel}</strong><small>{scale.romans[degreeIndex]} in {noteName(root)} {scale.name}</small></div><span className={`harmony-status ${classification.toLowerCase().replace(" ", "-")}`}>{classification}</span></div>
      <div className="chord-concepts"><article><span>01 · Formula</span><strong>{quality.degrees.join(" · ")}</strong><p>The complete interval recipe. Extensions above 7 are named as 9, 11, and 13 even when the guitar voicing omits less important tones.</p></article><article><span>02 · Voicing</span><strong>{voicing.label}</strong><p>A playable placement of the formula. Guitar voicings often omit the 5th, duplicate roots, or rearrange notes to fit the hands.</p></article><article><span>03 · Role</span><strong>{harmonicRole(degreeIndex)}</strong><p>{classification === "Diatonic" ? "Every selected pitch belongs to the home scale." : classification === "Borrowed" ? `The color comes from the parallel ${parallelScale.name.toLowerCase()} while the same root still relates to home.` : "At least one pitch sits outside both the home scale and its parallel partner, so voice-leading matters more than the label."}</p></article></div>
      <WhyThisWorks>{classification === "Diatonic" ? `${chordLabel} is fully inside the selected scale, so it reinforces the key even when the voicing changes.` : classification === "Borrowed" ? `${chordLabel} borrows a familiar color from the parallel key. Resolve its changed note by a half-step when possible.` : `${chordLabel} adds deliberate tension. Keep common tones and move altered notes by the smallest distance into the next chord.`}</WhyThisWorks>
      <div className="lab-sound-grid"><div className="voicing-panel"><LabChordDiagram frets={voicing.frets} /><div><span>Low E → high e</span><strong>{voicing.frets.map((fret) => fret === "x" ? "×" : fret).join("  ")}</strong><div className="action-row"><button type="button" className="primary-action" onClick={() => playLabVoicing(voicing.frets)}>▶ Hear voicing</button><button type="button" onClick={() => playMidiNotes(scale.intervals.map((interval) => 60 + root + interval), 0.8, 0.11)}>Hear scale</button></div></div></div><div><MiniFretboard root={root} intervals={scale.intervals} startFret={3} endFret={8} chordPitches={chordPitches} labelsByPitch={labelsByPitch} /><div className="legend-row"><span><i className="legend-dot chord" />Chord degree</span><span><i className="legend-dot scale" />Scale note</span></div></div></div>
      {chordPitches.some((pitch) => !scalePitches.includes(pitch)) ? <div className="outside-tones"><span>Changed tones</span>{chordPitches.filter((pitch) => !scalePitches.includes(pitch)).map((pitch) => <strong key={pitch}>{noteName(pitch)} · {labelsByPitch[pitch]}</strong>)}</div> : null}
    </section>
  );
}

function buildProgressionVoicing(root: number, chord: PracticeChord, rootString: 5 | 6) {
  const quality = CHORD_LAB_QUALITIES.find((item) => item.key === (chord.quality === "maj" ? "major" : chord.quality === "min" ? "minor" : "dom7")) ?? CHORD_LAB_QUALITIES[0];
  const shape = rootString === quality.rootString ? quality : { ...quality, rootString, voicing: rootString === 6 ? chord.quality === "min" ? [0, 2, 2, 0, 0, 0] : chord.quality === "dom7" ? [0, 2, 0, 1, 0, 0] : [0, 2, 2, 1, 0, 0] : chord.quality === "min" ? ["x", 0, 2, 2, 1, 0] : chord.quality === "dom7" ? ["x", 0, 2, 0, 2, 0] : ["x", 0, 2, 2, 2, 0] } as LabQuality;
  return buildLabVoicing((root + chord.offset) % 12, shape);
}

function voicingMidi(frets: (number | "x")[]) {
  const tuning = [40, 45, 50, 55, 59, 64];
  return frets.flatMap((fret, index) => fret === "x" ? [] : [tuning[index] + fret]);
}

function voiceMovement(previous: (number | "x")[], next: (number | "x")[]) {
  const from = voicingMidi(previous);
  return voicingMidi(next).reduce((sum, note) => sum + Math.min(...from.map((other) => Math.abs(note - other))), 0);
}

function connectProgressionVoicings(root: number, progression: PracticeChord[]) {
  let previous: (number | "x")[] | null = null;
  return progression.map((chord) => {
    const candidates = [buildProgressionVoicing(root, chord, 6), buildProgressionVoicing(root, chord, 5)];
    const selected = previous ? candidates.sort((a, b) => voiceMovement(previous!, a.frets) - voiceMovement(previous!, b.frets))[0] : candidates.sort((a, b) => a.rootFret - b.rootFret)[0];
    const movement = previous ? voiceMovement(previous, selected.frets) : 0;
    const common = previous ? voicingMidi(selected.frets).filter((note) => voicingMidi(previous!).some((prior) => prior % 12 === note % 12)).map((note) => noteName(note)) : [];
    previous = selected.frets;
    return { chord, selected, movement, common: [...new Set(common)] };
  });
}

function VoiceLeadingView() {
  const [styleKey, setStyleKey] = useState<StyleKey>("country");
  const [root, setRoot] = useState(7);
  const path = STYLE_PATHS[styleKey];
  const connected = useMemo(() => connectProgressionVoicings(root, path.progression), [path, root]);

  return (
    <section className="module-flow" aria-labelledby="voice-leading-title">
      <div className="module-heading"><div><p className="kicker">Keep notes, move less</p><h2 id="voice-leading-title">Voice-leading view</h2><p>Compare practical root-6 and root-5 shapes, then choose the version that keeps common tones and reduces jumps through the progression.</p></div></div>
      <div className="inline-controls two"><label><span>Progression</span><select value={styleKey} onChange={(event) => { const key = event.target.value as StyleKey; setStyleKey(key); setRoot(STYLE_PATHS[key].defaultRoot); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name} · {STYLE_PATHS[key].progression.map((chord) => chord.roman).join("–")}</option>)}</select></label><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label></div>
      <div className="voice-leading-chain">{connected.map((item, index) => <article key={`${item.chord.roman}-${index}`}><div className="voice-card-head"><span>{item.chord.roman}</span><strong>{chordName(root, item.chord)}</strong></div><LabChordDiagram frets={item.selected.frets} /><small>{item.selected.label}</small>{index > 0 ? <div className="movement-note"><span>Minimal motion · {item.movement}</span><strong>{item.common.length ? `Keep ${item.common.join(", ")}` : "Move each voice to its nearest chord tone"}</strong></div> : <div className="movement-note"><span>Starting voicing</span><strong>Comfortable neck area</strong></div>}<button type="button" onClick={() => playLabVoicing(item.selected.frets)}>▶ Hear</button></article>)}</div>
      <WhyThisWorks>Listeners follow individual notes inside a chord. Holding a common tone or moving one finger by a fret makes the progression sound connected, even when the chord names change.</WhyThisWorks>
    </section>
  );
}

function ChordLabSection() {
  const [module, setModule] = useState<"playground" | "voiceLeading">("playground");
  const modules = [{ key: "playground", label: "Chord playground", note: "Formula, voicing, role" }, { key: "voiceLeading", label: "Voice leading", note: "Minimal-motion shapes" }];
  return <WorkspaceFrame section="chords" modules={modules} activeModule={module} onModuleChange={(value) => setModule(value as "playground" | "voiceLeading")}>{module === "playground" ? <ChordPlayground /> : <VoiceLeadingView />}</WorkspaceFrame>;
}

function ChordTargetTrainer() {
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [root, setRoot] = useState(9);
  const [bpm, setBpm] = useState(72);
  const [startFret, setStartFret] = useState(5);
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const style = STYLE_PATHS[styleKey];
  const activeChord = style.progression[activeIndex];
  const chordRoot = (root + activeChord.offset) % 12;
  const intervals = chordIntervals(activeChord.quality);
  const chordPitches = intervals.map((interval) => (chordRoot + interval) % 12);
  const targetInterval = activeChord.quality === "min" ? 3 : 4;
  const targetPitch = (chordRoot + targetInterval) % 12;
  const targetDegree = activeChord.quality === "min" ? "♭3" : "3";
  const nearbyTarget = useMemo(() => {
    for (const string of STRING_TUNING) for (let fret = startFret; fret <= startFret + 4; fret += 1) if ((string.midi + fret) % 12 === targetPitch) return `${noteName(targetPitch)} (${targetDegree}) · ${string.label} string, fret ${fret}`;
    return `${noteName(targetPitch)} (${targetDegree})`;
  }, [startFret, targetDegree, targetPitch]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const next = (current + 1) % style.progression.length;
        playPracticeChord(root, style.progression[next]);
        return next;
      });
    }, (60000 / bpm) * 4);
    return () => window.clearInterval(timer);
  }, [bpm, playing, root, style]);

  function toggle() {
    if (playing) { setPlaying(false); return; }
    playPracticeChord(root, activeChord);
    setPlaying(true);
  }

  return (
    <section className="module-flow" aria-labelledby="target-title">
      <div className="module-heading"><div><p className="kicker">Hear it → see it → land</p><h2 id="target-title">Chord-change targeting</h2><p>The loop highlights nearby chord tones as the harmony changes. Use one target as the final note of each short phrase.</p></div><button className={`round-play ${playing ? "active" : ""}`} type="button" onClick={toggle} aria-label={playing ? "Stop progression" : "Play progression"}>{playing ? "■" : "▶"}</button></div>
      <div className="inline-controls four"><label><span>Style</span><select value={styleKey} onChange={(event) => { const key = event.target.value as StyleKey; setStyleKey(key); setRoot(STYLE_PATHS[key].defaultRoot); setActiveIndex(0); setPlaying(false); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Tempo · {bpm}</span><input type="range" min="50" max="130" value={bpm} onChange={(event) => setBpm(Number(event.target.value))} /></label><label><span>Neck area</span><select value={startFret} onChange={(event) => setStartFret(Number(event.target.value))}>{[0, 3, 5, 7, 9, 12].map((fret) => <option key={fret} value={fret}>Frets {fret}–{fret + 4}</option>)}</select></label></div>
      <div className="target-chords">{style.progression.map((chord, index) => <button type="button" key={`${chord.roman}-${index}`} className={activeIndex === index ? "active" : ""} onClick={() => { setActiveIndex(index); playPracticeChord(root, chord); }}><span>{chord.roman}</span><strong>{chordName(root, chord)}</strong></button>)}</div>
      <div className="target-prompt"><span>Target now</span><strong>{nearbyTarget}</strong><p>Play a two- or three-note idea, pause, then arrive here after the chord changes.</p></div>
      <WhyThisWorks>{noteName(targetPitch)} is the {targetDegree} of {chordName(root, activeChord)}. The 3rd tells your ear whether the chord is major or minor, so landing there makes the change sound intentional.</WhyThisWorks>
      <MiniFretboard root={root} intervals={style.scaleIntervals} startFret={startFret} endFret={startFret + 4} chordPitches={chordPitches} targetPitch={targetPitch} />
    </section>
  );
}

function EarFretboardTrainer() {
  const [mode, setMode] = useState<"note" | "degree">("note");
  const [root, setRoot] = useState(9);
  const [targetIndex, setTargetIndex] = useState(0);
  const [feedback, setFeedback] = useState("Listen, then find every matching location in this area.");
  const scale = STYLE_PATHS.blues;
  const degreeIntervals = [0, 3, 7, 10];
  const degreeLabels = ["1", "♭3", "5", "♭7"];
  const targetPitch = mode === "note" ? (root + targetIndex * 2 + 3) % 12 : (root + degreeIntervals[targetIndex % degreeIntervals.length]) % 12;
  const degreeLabel = degreeLabels[targetIndex % degreeLabels.length];
  const prompt = mode === "note" ? noteName(targetPitch) : `${degreeLabel} of ${noteName(root)}m7`;

  function next() { setTargetIndex((value) => (value + 1) % (mode === "note" ? 5 : degreeIntervals.length)); setFeedback("New target ready. Hear it before you hunt for it."); }
  function pick(pitch: number, midi: number, label: string) {
    playMidiNotes([midi], 0.4);
    setFeedback(pitch === targetPitch ? `Yes — ${label}. Find another one nearby.` : `${noteName(pitch)} is not the target yet. Compare it to ${prompt}.`);
  }

  return (
    <section className="module-flow" aria-labelledby="ear-title">
      <div className="module-heading"><div><p className="kicker">Name, hear, locate</p><h2 id="ear-title">Ear + fretboard drills</h2><p>Switch between absolute note names and scale degrees so the neck becomes both a map and a sound.</p></div></div>
      <div className="inline-controls three"><div><span className="field-label">Prompt type</span><div className="choice-row"><button type="button" className={mode === "note" ? "active" : ""} onClick={() => { setMode("note"); setTargetIndex(0); }}>Named note</button><button type="button" className={mode === "degree" ? "active" : ""} onClick={() => { setMode("degree"); setTargetIndex(0); }}>Minor-7 chord degree</button></div></div><label><span>Key center</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><div className="ear-target"><span>Find</span><strong>{prompt}</strong></div></div>
      <div className="ear-actions"><button type="button" onClick={() => playMidiNotes([60 + targetPitch], 0.7)}>▶ Hear target</button><button type="button" onClick={next}>Next prompt →</button><p aria-live="polite">{feedback}</p></div>
      <WhyThisWorks>{mode === "degree" ? `A chord degree keeps the same musical job in every key. The ${degreeLabel} of ${noteName(root)}m7 is ${noteName(targetPitch)} today.` : `Hearing ${noteName(targetPitch)} before you search links its sound to more than one physical location.`}</WhyThisWorks>
      <MiniFretboard root={root} intervals={scale.scaleIntervals} startFret={3} endFret={8} targetPitch={null} showLabels={false} onPick={pick} />
    </section>
  );
}

function PhraseBuilder() {
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [startDegree, setStartDegree] = useState("1");
  const [endDegree, setEndDegree] = useState("♭3");
  const [noteCount, setNoteCount] = useState(5);
  const [space, setSpace] = useState(2);
  const style = STYLE_PATHS[styleKey];
  const degreeIndex = (degree: string) => Math.max(0, style.scaleDegrees.indexOf(degree));
  const [phrase, setPhrase] = useState<string[]>(["1", "♭3", "—", "4", "♭3"]);

  function generate() {
    const middle = Array.from({ length: Math.max(0, noteCount - 2) }, (_, index) => style.scaleDegrees[(index * 2 + degreeIndex(startDegree) + 1) % style.scaleDegrees.length]);
    const notes = [startDegree, ...middle, endDegree];
    const withSpace = notes.flatMap((note, index) => index > 0 && index <= space ? ["—", note] : [note]);
    setPhrase(withSpace);
  }

  function play() {
    let beat = 0;
    phrase.forEach((degree) => {
      if (degree === "—") { beat += 1; return; }
      const interval = style.scaleIntervals[degreeIndex(degree)] ?? 0;
      window.setTimeout(() => playMidiNotes([57 + interval], 0.35), beat * 360);
      beat += 1;
    });
  }

  return (
    <section className="module-flow" aria-labelledby="phrase-title">
      <div className="module-heading"><div><p className="kicker">Fewer choices, stronger idea</p><h2 id="phrase-title">Phrase builder</h2><p>Set a beginning, an ending, and how much air the phrase needs. Fretwise supplies a small musical prompt—not a lick to copy.</p></div></div>
      <div className="inline-controls four"><label><span>Style</span><select value={styleKey} onChange={(event) => { const key = event.target.value as StyleKey; const nextStyle = STYLE_PATHS[key]; setStyleKey(key); setStartDegree(nextStyle.scaleDegrees[0]); setEndDegree(nextStyle.scaleDegrees[Math.min(2, nextStyle.scaleDegrees.length - 1)]); setPhrase([nextStyle.scaleDegrees[0], "—", nextStyle.scaleDegrees[Math.min(2, nextStyle.scaleDegrees.length - 1)]]); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>Start degree</span><select value={startDegree} onChange={(event) => setStartDegree(event.target.value)}>{style.scaleDegrees.map((degree) => <option key={degree}>{degree}</option>)}</select></label><label><span>End degree</span><select value={endDegree} onChange={(event) => setEndDegree(event.target.value)}>{style.scaleDegrees.map((degree) => <option key={degree}>{degree}</option>)}</select></label><label><span>Notes · {noteCount}</span><input type="range" min="3" max="8" value={noteCount} onChange={(event) => setNoteCount(Number(event.target.value))} /></label></div>
      <div className="space-control"><span>Required pauses</span><input aria-label="Required pauses" type="range" min="0" max="4" value={space} onChange={(event) => setSpace(Number(event.target.value))} /><strong>{space}</strong></div>
      <div className="phrase-output"><span>Degree prompt</span><div>{phrase.map((degree, index) => <strong className={degree === "—" ? "rest" : ""} key={`${degree}-${index}`}>{degree}</strong>)}</div><p>{phrase.filter((degree) => degree !== "—").map((degree) => noteName(style.defaultRoot + (style.scaleIntervals[degreeIndex(degree)] ?? 0))).join(" · ")}</p></div>
      <WhyThisWorks>Starting on {startDegree} establishes the idea; ending on {endDegree} {endDegree === "1" ? "resolves firmly to home" : "creates a clear color before the next phrase"}. The rests keep it from sounding like a scale exercise.</WhyThisWorks>
      <div className="action-row"><button type="button" className="primary-action" onClick={generate}>Build another prompt</button><button type="button" onClick={play}>▶ Hear the contour</button></div>
    </section>
  );
}

function RhythmCompanion() {
  const [styleKey, setStyleKey] = useState<StyleKey>("bluegrass");
  const [bpm, setBpm] = useState(88);
  const [shape, setShape] = useState("Open / cowboy");
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const path = STYLE_PATHS[styleKey];
  const strokes = useMemo(() => path.rhythm.split(" "), [path.rhythm]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setBeat((value) => {
        const next = (value + 1) % strokes.length;
        if (strokes[next] !== "·") playMidiNotes([strokes[next] === "Bass" ? 45 : 69], 0.08);
        return next;
      });
    }, 60000 / bpm / 2);
    return () => window.clearInterval(timer);
  }, [bpm, playing, strokes]);

  return (
    <section className="module-flow" aria-labelledby="rhythm-title">
      <div className="module-heading"><div><p className="kicker">Time before speed</p><h2 id="rhythm-title">Rhythm companion</h2><p>Practice one groove against real chord movement, then keep the same pulse when you switch to single-note fills.</p></div><button type="button" className={`round-play ${playing ? "active" : ""}`} onClick={() => { setPlaying((value) => !value); setBeat(0); playMidiNotes([69], 0.08); }}>{playing ? "■" : "▶"}</button></div>
      <div className="inline-controls three"><label><span>Style</span><select value={styleKey} onChange={(event) => setStyleKey(event.target.value as StyleKey)}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>Chord shape</span><select value={shape} onChange={(event) => setShape(event.target.value)}><option>Open / cowboy</option><option>Root-6 E shape</option><option>Root-5 A shape</option></select></label><label><span>Tempo · {bpm}</span><input type="range" min="50" max="140" value={bpm} onChange={(event) => setBpm(Number(event.target.value))} /></label></div>
      <div className="rhythm-sequence">{strokes.map((stroke, index) => <span key={`${stroke}-${index}`} className={beat === index && playing ? "active" : ""}>{stroke}</span>)}</div>
      <div className="rhythm-context"><span>{path.groove}</span><strong>{path.progression.map((chord) => chordName(path.defaultRoot, chord)).join(" · ")}</strong><p>{shape} · {path.scaleName} for fills</p></div>
      <WhyThisWorks>The groove stays constant while the chord shape changes. That frees your ear to notice when a short {path.scaleName} fill can answer the rhythm without rushing it.</WhyThisWorks>
    </section>
  );
}

function autoCorrelate(buffer: Float32Array, sampleRate: number) {
  let rms = 0;
  for (const sample of buffer) rms += sample * sample;
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.015) return null;
  let bestOffset = -1;
  let bestCorrelation = 0;
  const maxOffset = Math.min(1000, Math.floor(buffer.length / 2));
  for (let offset = 8; offset < maxOffset; offset += 1) {
    let difference = 0;
    for (let index = 0; index < buffer.length - offset; index += 1) difference += Math.abs(buffer[index] - buffer[index + offset]);
    const correlation = 1 - difference / (buffer.length - offset);
    if (correlation > bestCorrelation) { bestCorrelation = correlation; bestOffset = offset; }
  }
  return bestCorrelation > 0.88 && bestOffset > 0 ? sampleRate / bestOffset : null;
}

function PitchCoach() {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [root, setRoot] = useState(9);
  const [chordIndex, setChordIndex] = useState(0);
  const [detected, setDetected] = useState<{ note: string; frequency: number; kind: string; reason: string } | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micRequest = useRef(0);
  const contextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);
  const lastMidiRef = useRef<number | null>(null);
  const path = STYLE_PATHS[styleKey];
  const chord = path.progression[chordIndex];

  const stop = useCallback(() => {
    micRequest.current++;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (contextRef.current) void contextRef.current.close();
    streamRef.current = null; contextRef.current = null; frameRef.current = null; lastMidiRef.current = null;
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), [stop]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) { setStatus("unsupported"); return; }
    const request = ++micRequest.current;
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (request !== micRequest.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const context = getAudioContext();
      if (!context) { stream.getTracks().forEach((track) => track.stop()); setStatus("unsupported"); return; }
      contextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      context.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);
      setStatus("listening");

      const detect = () => {
        analyser.getFloatTimeDomainData(buffer);
        const frequency = autoCorrelate(buffer, context.sampleRate);
        if (frequency) {
          const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
          if (midi !== lastMidiRef.current) {
            lastMidiRef.current = midi;
            const pitch = ((midi % 12) + 12) % 12;
            const chordRoot = (root + chord.offset) % 12;
            const chordPitchIntervals = chordIntervals(chord.quality);
            const relativeToChord = ((pitch - chordRoot) % 12 + 12) % 12;
            const chordToneIndex = chordPitchIntervals.indexOf(relativeToChord);
            const scaleIndex = path.scaleIntervals.indexOf(((pitch - root) % 12 + 12) % 12);
            const chordDegreeNames = chord.quality === "dom7" ? ["root", "3rd", "5th", "♭7"] : chord.quality === "min" ? ["root", "♭3rd", "5th"] : ["root", "3rd", "5th"];
            const kind = chordToneIndex >= 0 ? "Chord tone" : scaleIndex >= 0 ? "Scale tone" : "Outside note";
            const reason = chordToneIndex >= 0 ? `${noteName(pitch)} is the ${chordDegreeNames[chordToneIndex]} of ${chordName(root, chord)}.` : scaleIndex >= 0 ? `${noteName(pitch)} belongs to ${noteName(root)} ${path.scaleName}, but it is not in the current chord.` : `${noteName(pitch)} is outside both the current chord and selected scale. Treat it as tension and move deliberately.`;
            setDetected({ note: noteName(pitch), frequency, kind, reason });
          }
        }
        frameRef.current = requestAnimationFrame(detect);
      };
      detect();
    } catch {
      if (request !== micRequest.current) return;
      stop();
      setStatus("blocked");
    }
  }

  return (
    <section className="module-flow" aria-labelledby="pitch-title">
      <div className="module-heading"><div><p className="kicker">One clean note at a time</p><h2 id="pitch-title">Single-note pitch coach</h2><p>Play a sustained single note. Fretwise estimates its pitch and classifies the landing against the current chord and scale.</p></div><span className="privacy-chip">Mic stays local</span></div>
      <div className="accuracy-note"><strong>Best with single notes:</strong><p>This is not chord or polyphonic recognition. Let one clean note ring, mute the other strings, and use the result as feedback—not a studio-grade tuner.</p></div>
      <div className="inline-controls three"><label><span>Style</span><select value={styleKey} onChange={(event) => { const key = event.target.value as StyleKey; setStyleKey(key); setRoot(STYLE_PATHS[key].defaultRoot); setChordIndex(0); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Current chord</span><select value={chordIndex} onChange={(event) => setChordIndex(Number(event.target.value))}>{path.progression.map((item, index) => <option key={`${item.roman}-${index}`} value={index}>{item.roman} · {chordName(root, item)}</option>)}</select></label></div>
      <div className={`pitch-readout ${detected?.kind.toLowerCase().replace(" ", "-") ?? "waiting"}`}><div><span>Detected</span><strong>{detected?.note ?? "—"}</strong><small>{detected ? `${detected.frequency.toFixed(1)} Hz` : "Play one steady note"}</small></div><div><span>Landing</span><strong>{detected?.kind ?? "Waiting"}</strong><p>{detected?.reason ?? "Start listening, then play a single note near your microphone."}</p></div></div>
      <div className="action-row"><button type="button" className="primary-action" disabled={status === "requesting"} onClick={status === "listening" ? stop : start}>{status === "listening" ? "Stop listening" : status === "requesting" ? "Requesting microphone…" : "Start microphone"}</button>{status === "blocked" ? <p className="inline-error">Microphone access was unavailable. Check browser permission and try again; every other drill still works without it.</p> : status === "unsupported" ? <p className="inline-error">Live pitch detection is not supported in this browser.</p> : null}</div>
    </section>
  );
}

function TensionMap() {
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [root, setRoot] = useState(STYLE_PATHS.blues.defaultRoot);
  const [chordIndex, setChordIndex] = useState(0);
  const path = STYLE_PATHS[styleKey];
  const chord = path.progression[chordIndex];
  const chordRoot = (root + chord.offset) % 12;
  const stable = chordIntervals(chord.quality).map((interval) => (chordRoot + interval) % 12);
  const scale = path.scaleIntervals.map((interval) => (root + interval) % 12);

  function nearestStable(pitch: number) {
    return stable.map((target) => {
      const upward = (target - pitch + 12) % 12;
      const downward = upward - 12;
      const distance = Math.abs(upward) <= Math.abs(downward) ? upward : downward;
      return { target, distance };
    }).sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance))[0];
  }

  function classification(pitch: number) {
    if (stable.includes(pitch)) return { kind: "Stable chord tone", className: "stable", resolution: null };
    const resolution = nearestStable(pitch);
    if (scale.includes(pitch)) return { kind: "Usable color tone", className: "color", resolution };
    return { kind: "Tension note", className: "tension", resolution };
  }

  return (
    <section className="module-flow" aria-labelledby="tension-map-title">
      <div className="module-heading"><div><p className="kicker">Know where each note wants to go</p><h2 id="tension-map-title">Tension map</h2><p>Classify every note against the active chord, then hear a practical one-step resolution into a stable chord tone.</p></div></div>
      <div className="inline-controls three"><label><span>Style</span><select value={styleKey} onChange={(event) => { const key = event.target.value as StyleKey; setStyleKey(key); setRoot(STYLE_PATHS[key].defaultRoot); setChordIndex(0); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Active chord</span><select value={chordIndex} onChange={(event) => setChordIndex(Number(event.target.value))}>{path.progression.map((item, index) => <option key={`${item.roman}-${index}`} value={index}>{item.roman} · {chordName(root, item)}</option>)}</select></label></div>
      <div className="tension-map-grid">{NOTES.map((note, pitch) => { const result = classification(pitch); return <button type="button" key={note} className={result.className} onClick={() => result.resolution ? playMelody([60 + pitch, 60 + result.resolution.target], 0.42) : playMelody([60 + pitch], 0.55)}><strong>{note}</strong><span>{result.kind}</span><small>{result.resolution ? `Resolve ${result.resolution.distance > 0 ? "up" : "down"} to ${noteName(result.resolution.target)}` : `Inside ${chordName(root, chord)}`}</small></button>; })}</div>
      <WhyThisWorks>Chord tones sound settled because they define {chordName(root, chord)}. Scale tones add color without leaving the key; outside notes create stronger tension, so their nearest chord tone makes a clear destination.</WhyThisWorks>
    </section>
  );
}

function MiniTranscriptionTrainer() {
  const [root, setRoot] = useState(7);
  const [length, setLength] = useState(3);
  const [phrase, setPhrase] = useState<number[]>([67, 69, 71]);
  const [answerIndex, setAnswerIndex] = useState(0);
  const [message, setMessage] = useState("Listen, then find the first note anywhere in the neck area.");
  const intervals = [0, 2, 4, 7, 9];
  const targetPitch = phrase[answerIndex] % 12;

  function newPhrase() {
    const notes = Array.from({ length }, () => {
      const interval = intervals[Math.floor(Math.random() * intervals.length)];
      return 60 + root + interval;
    });
    setPhrase(notes); setAnswerIndex(0); setMessage("New phrase ready. Listen as often as you need, then find note one.");
    playMelody(notes);
  }

  function pick(pitch: number) {
    if (answerIndex >= phrase.length) return;
    if (pitch === targetPitch) {
      const next = answerIndex + 1;
      setAnswerIndex(next);
      setMessage(next === phrase.length ? "Phrase found. Hear it once more, then generate another." : `Correct. Now find note ${next + 1}.`);
    } else {
      setMessage("That pitch is not next. Replay the phrase and compare whether your choice sounds higher or lower.");
    }
  }

  return (
    <section className="module-flow" aria-labelledby="transcription-title">
      <div className="module-heading"><div><p className="kicker">Generated call and response</p><h2 id="transcription-title">Mini transcription trainer</h2><p>Fretwise plays a short original note pattern. Find each pitch on the fretboard in the order you heard it.</p></div><span className="privacy-chip">No song content</span></div>
      <div className="inline-controls two"><label><span>Key</span><select value={root} onChange={(event) => { setRoot(Number(event.target.value)); setAnswerIndex(0); }}>{NOTES.map((note, index) => <option key={note} value={index}>{note} major pentatonic</option>)}</select></label><label><span>Phrase length</span><select value={length} onChange={(event) => setLength(Number(event.target.value))}><option value={2}>2 notes</option><option value={3}>3 notes</option><option value={4}>4 notes</option></select></label></div>
      <div className="transcription-call"><div><span>Progress</span><strong>{Math.min(answerIndex, phrase.length)} / {phrase.length} notes found</strong><p aria-live="polite">{message}</p></div><div className="action-row"><button type="button" className="primary-action" onClick={() => playMelody(phrase)}>▶ Play call</button><button type="button" onClick={newPhrase}>New phrase</button></div></div>
      <MiniFretboard root={root} intervals={intervals} startFret={3} endFret={9} showLabels={false} onPick={(pitch) => pick(pitch)} />
      <WhyThisWorks>A tiny pitch set lets you compare contour and distance before note names get in the way. Finding the same pitch in more than one place also trains the guitar&apos;s repeating fretboard layout.</WhyThisWorks>
    </section>
  );
}

function TrainSection() {
  const [module, setModule] = useState<TrainModule>("targets");
  return <WorkspaceFrame section="train" modules={TRAIN_MODULES} activeModule={module} onModuleChange={(value) => setModule(value as TrainModule)}>{module === "targets" ? <ChordTargetTrainer /> : module === "tension" ? <TensionMap /> : module === "ear" ? <EarFretboardTrainer /> : module === "transcribe" ? <MiniTranscriptionTrainer /> : module === "phrases" ? <PhraseBuilder /> : module === "rhythm" ? <RhythmCompanion /> : <PitchCoach />}</WorkspaceFrame>;
}

function BackingBandSection() {
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [progressionKey, setProgressionKey] = useState<StyleKey>("blues");
  const [root, setRoot] = useState(STYLE_PATHS.blues.defaultRoot);
  const [tempo, setTempo] = useState(92);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const progression = STYLE_PATHS[progressionKey].progression;
  const activeChordIndex = Math.floor(beat / 4) % progression.length;

  useEffect(() => {
    if (!playing) return;
    const chordIndex = Math.floor(beat / 4) % progression.length;
    const chord = progression[chordIndex];
    const beatInBar = beat % 4;
    const chordRoot = (root + chord.offset) % 12;
    if (beatInBar === 0) playPracticeChord(root, chord);
    const bassOctave = styleKey === "rock" ? 36 : 40;
    playMidiNotes([bassOctave + chordRoot + (beatInBar === 2 ? 7 : 0)], Math.max(0.16, 24 / tempo));
    if ((styleKey === "bluegrass" || styleKey === "country") && beatInBar % 2 === 1) playMidiNotes([72 + chordRoot, 76 + chordRoot], 0.12);
    if (styleKey === "rock" && beatInBar === 2) playMidiNotes([48 + chordRoot, 55 + chordRoot], 0.18);
  }, [playing, beat, progression, root, styleKey, tempo]);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => setBeat((current) => (current + 1) % (progression.length * 4)), 60000 / tempo);
    return () => window.clearInterval(interval);
  }, [playing, tempo, progression.length]);

  function toggle() {
    if (playing) { setPlaying(false); setBeat(0); }
    else { setBeat(0); setPlaying(true); }
  }

  return (
    <WorkspaceFrame section="band">
      <section className="module-flow" aria-labelledby="band-title">
        <div className="module-heading"><div><p className="kicker">Local backing-band loop</p><h2 id="band-title">Set the groove, then practice over it</h2><p>Combine a simple chord bed, bass movement, and rhythmic accents without downloads, accounts, or outside tracks.</p></div><span className="privacy-chip">Web Audio only</span></div>
        <div className="accuracy-note"><strong>A purposeful sketch, not a studio band:</strong><p>The accompaniment is synthesized and intentionally simple. It is useful for time, chord awareness, and repetition—not realistic drums, amps, or human feel.</p></div>
        <div className="inline-controls four"><label><span>Key</span><select value={root} onChange={(event) => setRoot(Number(event.target.value))}>{NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}</select></label><label><span>Style / feel</span><select value={styleKey} onChange={(event) => setStyleKey(event.target.value as StyleKey)}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name} · {STYLE_PATHS[key].groove}</option>)}</select></label><label><span>Progression</span><select value={progressionKey} onChange={(event) => { setProgressionKey(event.target.value as StyleKey); setBeat(0); }}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].progression.map((chord) => chord.roman).join(" – ")}</option>)}</select></label><label><span>Tempo · {tempo} BPM</span><input type="range" min="55" max="165" value={tempo} onChange={(event) => setTempo(Number(event.target.value))} /></label></div>
        <div className="band-transport"><button type="button" className={playing ? "stop-action" : "primary-action"} onClick={toggle}>{playing ? "■ Stop loop" : "▶ Start loop"}</button><div className="band-meter" aria-live="polite"><span>{playing ? `Beat ${(beat % 4) + 1}` : "Ready"}</span><strong>{chordName(root, progression[activeChordIndex])}</strong><small>{STYLE_PATHS[styleKey].groove}</small></div></div>
        <div className="band-progression">{progression.map((chord, index) => <button type="button" key={`${chord.roman}-${index}`} className={playing && activeChordIndex === index ? "active" : ""} onClick={() => { setBeat(index * 4); playPracticeChord(root, chord); }}><span>{chord.roman}</span><strong>{chordName(root, chord)}</strong><small>{index === activeChordIndex && playing ? "Playing" : "4 beats"}</small></button>)}</div>
        <div className="band-practice-prompt"><span>Practice focus</span><strong>{STYLE_PATHS[styleKey].focus}</strong><p>Use {noteName(root)} {STYLE_PATHS[styleKey].scaleName} for short fills and leave at least one bar of space.</p></div>
        <WhyThisWorks>The repeating harmony frees attention for timing. The bass states the root and 5th, while the chord bed makes each change audible enough to practice intentional landing notes.</WhyThisWorks>
      </section>
    </WorkspaceFrame>
  );
}

function readNotebook<T>(key: string, valid: (row: Record<string, unknown>) => boolean): T[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(rows)) return [];
    return rows.filter((row) => row && typeof row === "object" && valid(row));
  } catch {
    return [];
  }
}

function SongsSection() {
  const [songs, setSongs] = useState<SongEntry[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [keyName, setKeyName] = useState("G");
  const [progression, setProgression] = useState("I – IV – V – I");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setSongs(readNotebook<SongEntry>("fretwise-song-notebook", (row) =>
        ["id", "title", "keyName", "progression", "notes"].every((name) => typeof row[name] === "string")
        && typeof row.updatedAt === "number"));
    });
    return () => { cancelled = true; };
  }, []);

  function persist(next: SongEntry[]) {
    setSongs(next);
    try { window.localStorage.setItem("fretwise-song-notebook", JSON.stringify(next)); } catch { /* Storage can be unavailable in private browsing. */ }
  }

  function resetForm() { setEditingId(null); setTitle(""); setKeyName("G"); setProgression("I – IV – V – I"); setNotes(""); }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    const entry: SongEntry = { id: editingId ?? crypto.randomUUID(), title: title.trim(), keyName, progression: progression.trim(), notes: notes.trim(), updatedAt: Date.now() };
    persist(editingId ? songs.map((song) => song.id === editingId ? entry : song) : [entry, ...songs]);
    resetForm();
  }
  function edit(song: SongEntry) { setEditingId(song.id); setTitle(song.title); setKeyName(song.keyName); setProgression(song.progression); setNotes(song.notes); }

  return (
    <WorkspaceFrame section="songs">
      <section className="module-flow notebook-layout" aria-labelledby="songs-title">
        <div className="module-heading"><div><p className="kicker">Local song notebook</p><h2 id="songs-title">A small record of what you&apos;re working on</h2><p>Keep only practical context: song name, key, number-system movement, and the next thing to practice.</p></div><span className="privacy-chip">No cloud account</span></div>
        <div className="notebook-grid">
          <form className="song-form" onSubmit={save}><h3>{editingId ? "Update song" : "Add a song"}</h3><label><span>Song name</span><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Working title" required /></label><label><span>Key</span><select value={keyName} onChange={(event) => setKeyName(event.target.value)}>{NOTES.map((note) => <option key={note}>{note}</option>)}</select></label><label><span>Progression or number system</span><input value={progression} onChange={(event) => setProgression(event.target.value)} placeholder="I – V – vi – IV" /></label><label><span>Practice note</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Example: land on the 3rd when the IV chord arrives." rows={5} /></label><small>Use your own brief practice notes. Fretwise does not store or supply tabs or lyrics.</small><div className="action-row"><button className="primary-action" type="submit">{editingId ? "Save changes" : "Save locally"}</button>{editingId ? <button type="button" onClick={resetForm}>Cancel</button> : null}</div></form>
          <div className="song-list">{songs.length === 0 ? <div className="empty-state"><span>♪</span><strong>No songs saved yet</strong><p>Add one song and one next action. That is enough to make this useful.</p></div> : songs.map((song) => <article key={song.id} className="song-card"><div><span>{song.keyName}</span><strong>{song.title}</strong><small>{song.progression || "Progression not added"}</small></div><p>{song.notes || "No practice note yet."}</p><footer><button type="button" onClick={() => edit(song)}>Edit</button><button type="button" className="danger-text" onClick={() => persist(songs.filter((item) => item.id !== song.id))}>Remove</button></footer></article>)}</div>
        </div>
      </section>
    </WorkspaceFrame>
  );
}

const RECORDING_DB = "fretwise-local-recordings";
const RECORDING_STORE = "takes";

function openRecordingDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(RECORDING_DB, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(RECORDING_STORE)) request.result.createObjectStore(RECORDING_STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readRecordings() {
  const db = await openRecordingDb();
  return new Promise<StoredRecording[]>((resolve, reject) => {
    const request = db.transaction(RECORDING_STORE, "readonly").objectStore(RECORDING_STORE).getAll();
    request.onsuccess = () => { db.close(); resolve((request.result as StoredRecording[]).sort((a, b) => b.createdAt - a.createdAt)); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function updateRecordings(change: (store: IDBObjectStore) => void) {
  const db = await openRecordingDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(RECORDING_STORE, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error("Recording storage is unavailable."));
      change(transaction.objectStore(RECORDING_STORE));
    });
  } finally { db.close(); }
}

type TechniqueKey = "bends" | "vibrato" | "slides" | "muting" | "timing";
type TechniqueEntry = { id: string; technique: TechniqueKey; minutes: number; tempo: number; note: string; createdAt: number };

const TECHNIQUES: Record<TechniqueKey, { label: string; prompt: string; listen: string }> = {
  bends: { label: "Bends", prompt: "Match a fretted target pitch, then bend up to it slowly without overshooting.", listen: "Pitch center and a clean release" },
  vibrato: { label: "Vibrato", prompt: "Hold one note, wait briefly, then add an even pulse from the wrist.", listen: "Consistent width and relaxed timing" },
  slides: { label: "Slides", prompt: "Pick once, keep finger pressure, and arrive exactly on the next beat.", listen: "Clear destination pitch" },
  muting: { label: "Muting", prompt: "Play one note while both hands quietly stop every neighboring string.", listen: "Silence around the intended note" },
  timing: { label: "Timing", prompt: "Play a two-note idea against the click, then leave the same amount of space.", listen: "Even placement and deliberate rests" },
};

function TechniqueTracker() {
  const [technique, setTechnique] = useState<TechniqueKey>("bends");
  const [minutes, setMinutes] = useState(5);
  const [tempo, setTempo] = useState(72);
  const [note, setNote] = useState("");
  const [entries, setEntries] = useState<TechniqueEntry[]>([]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setEntries(readNotebook<TechniqueEntry>("fretwise-technique-notes", (row) =>
        typeof row.id === "string" && typeof row.note === "string" && typeof row.technique === "string"
        && Object.hasOwn(TECHNIQUES, row.technique) && typeof row.minutes === "number"
        && typeof row.tempo === "number" && typeof row.createdAt === "number"));
    });
    return () => { cancelled = true; };
  }, []);

  function persist(next: TechniqueEntry[]) {
    setEntries(next);
    try { window.localStorage.setItem("fretwise-technique-notes", JSON.stringify(next)); } catch { /* Private browsing may limit storage. */ }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    persist([{ id: crypto.randomUUID(), technique, minutes, tempo, note: note.trim(), createdAt: Date.now() }, ...entries]);
    setNote("");
  }

  const current = TECHNIQUES[technique];
  return (
    <section className="module-flow" aria-labelledby="technique-title">
      <div className="module-heading"><div><p className="kicker">Focus without streak pressure</p><h2 id="technique-title">Technique tracker</h2><p>Choose one physical detail, practice it briefly, and save an observation that will make the next session more specific.</p></div><span className="privacy-chip">Local notes</span></div>
      <div className="technique-picker">{(Object.keys(TECHNIQUES) as TechniqueKey[]).map((key) => <button type="button" key={key} className={technique === key ? "active" : ""} onClick={() => setTechnique(key)}>{TECHNIQUES[key].label}</button>)}</div>
      <div className="technique-grid"><form className="technique-card" onSubmit={save}><span>{current.label} focus</span><strong>{current.prompt}</strong><p>Listen for: {current.listen}.</p><div className="inline-controls two"><label><span>Minutes</span><select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}><option value={3}>3</option><option value={5}>5</option><option value={10}>10</option><option value={15}>15</option></select></label><label><span>Tempo</span><input type="number" min="40" max="220" value={tempo} onChange={(event) => setTempo(Number(event.target.value))} /></label></div><label><span>What changed or needs attention?</span><textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Example: bend reached pitch, but the release still makes noise." /></label><button type="submit" className="primary-action">Save local note</button></form><div className="technique-history"><h3>Recent observations</h3>{entries.length === 0 ? <div className="empty-state compact"><strong>No technique notes yet</strong><p>There is no streak to protect. Save only an observation you want to use.</p></div> : entries.slice(0, 8).map((entry) => <article key={entry.id}><div><strong>{TECHNIQUES[entry.technique].label}</strong><span>{entry.minutes} min · {entry.tempo} BPM · {new Date(entry.createdAt).toLocaleDateString()}</span></div><p>{entry.note || "Session completed without a written note."}</p><button type="button" className="danger-text" onClick={() => persist(entries.filter((item) => item.id !== entry.id))}>Remove</button></article>)}</div></div>
      <WhyThisWorks>Technique improves when attention stays on one controllable detail. A short written observation makes the next repetition purposeful without turning consistency into a score.</WhyThisWorks>
    </section>
  );
}

function ReviewSection() {
  const [module, setModule] = useState<ReviewModule>("record");
  const [recordings, setRecordings] = useState<RecordingView[]>([]);
  const [status, setStatus] = useState<"idle" | "requesting" | "recording" | "preview" | "blocked" | "unsupported">("idle");
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  const [reflection, setReflection] = useState("");
  const [styleKey, setStyleKey] = useState<StyleKey>("blues");
  const [contextNote, setContextNote] = useState("Chord-tone landing practice");
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micRequest = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const rows = await readRecordings();
      setRecordings((current) => { current.forEach((item) => URL.revokeObjectURL(item.url)); return rows.map((row) => ({ ...row, url: URL.createObjectURL(row.blob) })); });
    } catch { setRecordings([]); }
  }, []);

  const cancelCapture = useCallback(() => {
    micRequest.current++;
    if (recorderRef.current) recorderRef.current.onstop = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => void refresh());
    return () => { cancelAnimationFrame(frame); cancelCapture(); };
  }, [refresh, cancelCapture]);

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setStatus("unsupported"); return; }
    const request = ++micRequest.current;
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== micRequest.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        setPreview((current) => { if (current) URL.revokeObjectURL(current.url); return { blob, url }; });
        stream.getTracks().forEach((track) => track.stop());
        setStatus("preview");
      };
      recorderRef.current = recorder; recorder.start(); setStatus("recording");
    } catch {
      if (request !== micRequest.current) return;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      setStatus("blocked");
    }
  }

  function stopRecording() { if (recorderRef.current?.state === "recording") recorderRef.current.stop(); }
  function discard() { if (preview) URL.revokeObjectURL(preview.url); setPreview(null); setReflection(""); setStatus("idle"); }
  async function keep() {
    if (!preview || saving) return;
    setSaving(true);
    setStorageError("");
    const take: StoredRecording = { id: crypto.randomUUID(), blob: preview.blob, createdAt: Date.now(), reflection: reflection.trim(), context: `${STYLE_PATHS[styleKey].name} · ${contextNote.trim() || "General practice"}` };
    try {
      await updateRecordings((store) => store.put(take));
      discard();
      await refresh();
    } catch {
      setStorageError("Could not save this take. Your preview is still available. Check your browser storage and try again.");
    } finally { setSaving(false); }
  }

  return (
    <WorkspaceFrame section="review" modules={REVIEW_MODULES} activeModule={module} onModuleChange={(value) => {
      if (value !== module) {
        micRequest.current++;
        if (status === "requesting") setStatus("idle");
        stopRecording();
        setModule(value as ReviewModule);
      }
    }}>
      {module === "technique" ? <TechniqueTracker /> : <section className="module-flow" aria-labelledby="review-title">
        <div className="module-heading"><div><p className="kicker">Local record and review</p><h2 id="review-title">Keep the observation, not every take</h2><p>Record a short phrase or chorus, listen once, and save it only when the reflection will help your next session.</p></div><span className="privacy-chip">IndexedDB · this device only</span></div>
        <div className="review-grid">
          <div className="recorder-card"><div className={`record-orb ${status === "recording" ? "live" : ""}`}><span>{status === "recording" ? "REC" : "●"}</span></div><h3>{status === "recording" ? "Recording locally…" : status === "preview" ? "Listen before you keep it" : "Ready for a short take"}</h3><p>No audio leaves the browser. Microphone permission is used only while recording.</p>{preview ? <audio controls src={preview.url}>Your browser does not support local audio playback.</audio> : null}<div className="action-row centered">{status === "recording" ? <button type="button" className="stop-action" onClick={stopRecording}>Stop recording</button> : !preview ? <button type="button" className="primary-action" disabled={status === "requesting"} onClick={startRecording}>{status === "requesting" ? "Waiting for microphone…" : "Start recording"}</button> : null}</div>{status === "blocked" ? <p className="inline-error">Microphone access was unavailable. Check browser permission, or continue with written reflection only.</p> : status === "unsupported" ? <p className="inline-error">Recording is not supported in this browser.</p> : null}</div>
          <div className="reflection-card"><h3>Practice context</h3><label><span>Style</span><select value={styleKey} onChange={(event) => setStyleKey(event.target.value as StyleKey)}>{(Object.keys(STYLE_PATHS) as StyleKey[]).map((key) => <option key={key} value={key}>{STYLE_PATHS[key].name}</option>)}</select></label><label><span>What were you practicing?</span><input value={contextNote} onChange={(event) => setContextNote(event.target.value)} /></label><label><span>One useful reflection</span><textarea rows={5} value={reflection} onChange={(event) => setReflection(event.target.value)} placeholder="Example: the phrase sounded stronger when I waited for the IV chord before landing on its 3rd." /></label>{preview ? <div className="action-row"><button type="button" className="primary-action" onClick={keep} disabled={saving}>{saving ? "Saving…" : "Keep locally"}</button><button type="button" onClick={discard} disabled={saving}>Discard take</button></div> : <small>Record a take to unlock keep/discard.</small>}</div>
        </div>
        {storageError && <p role="alert">{storageError}</p>}
        <div className="saved-takes"><div className="saved-takes-head"><h3>Saved takes</h3><span>{recordings.length} local</span></div>{recordings.length === 0 ? <div className="empty-state compact"><strong>No saved takes</strong><p>Your first useful reflection will appear here.</p></div> : recordings.map((recording) => <article className="take-card" key={recording.id}><audio controls src={recording.url}>Local recording</audio><div><span>{new Date(recording.createdAt).toLocaleDateString()} · {recording.context}</span><p>{recording.reflection || "No reflection added."}</p></div><button type="button" className="danger-text" onClick={async () => { try { await updateRecordings((store) => store.delete(recording.id)); setStorageError(""); await refresh(); } catch { setStorageError("Could not delete this take. Try again."); } }}>Delete</button></article>)}</div>
      </section>}
    </WorkspaceFrame>
  );
}

export function LearningWorkspace({ section }: { section: WorkspaceSection }) {
  if (section === "learn") return <LearnSection />;
  if (section === "train") return <TrainSection />;
  if (section === "chords") return <ChordLabSection />;
  if (section === "band") return <BackingBandSection />;
  if (section === "songs") return <SongsSection />;
  return <ReviewSection />;
}
