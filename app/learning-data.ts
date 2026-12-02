export const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;

export type StyleKey = "blues" | "rock" | "bluegrass" | "country";
export type ChordQuality = "maj" | "min" | "dom7";

export type PracticeChord = {
  roman: string;
  offset: number;
  quality: ChordQuality;
};

export type StylePath = {
  name: string;
  promise: string;
  color: string;
  defaultRoot: number;
  scaleName: string;
  scaleIntervals: number[];
  scaleDegrees: string[];
  progression: PracticeChord[];
  groove: string;
  rhythm: string;
  focus: string;
};

export const STYLE_PATHS: Record<StyleKey, StylePath> = {
  blues: {
    name: "Blues",
    promise: "Phrase with space and land on the change.",
    color: "Grit and release",
    defaultRoot: 9,
    scaleName: "Minor pentatonic + blues color",
    scaleIntervals: [0, 3, 5, 6, 7, 10],
    scaleDegrees: ["1", "♭3", "4", "♭5", "5", "♭7"],
    progression: [
      { roman: "I7", offset: 0, quality: "dom7" },
      { roman: "IV7", offset: 5, quality: "dom7" },
      { roman: "I7", offset: 0, quality: "dom7" },
      { roman: "V7", offset: 7, quality: "dom7" },
    ],
    groove: "Slow shuffle",
    rhythm: "D · D U · U D U",
    focus: "Aim for the 3rd of each chord, then answer with a short blues phrase.",
  },
  rock: {
    name: "Rock",
    promise: "Connect punchy shapes without losing the groove.",
    color: "Drive and contrast",
    defaultRoot: 4,
    scaleName: "Minor pentatonic",
    scaleIntervals: [0, 3, 5, 7, 10],
    scaleDegrees: ["1", "♭3", "4", "5", "♭7"],
    progression: [
      { roman: "I", offset: 0, quality: "maj" },
      { roman: "♭VII", offset: 10, quality: "maj" },
      { roman: "IV", offset: 5, quality: "maj" },
      { roman: "I", offset: 0, quality: "maj" },
    ],
    groove: "Straight eighths",
    rhythm: "D D · D U D U",
    focus: "Use the root for authority and the minor 3rd as a bend or passing color.",
  },
  bluegrass: {
    name: "Bluegrass",
    promise: "Tie chord shapes to clean runs and strong beats.",
    color: "Motion and clarity",
    defaultRoot: 7,
    scaleName: "Major pentatonic",
    scaleIntervals: [0, 2, 4, 7, 9],
    scaleDegrees: ["1", "2", "3", "5", "6"],
    progression: [
      { roman: "I", offset: 0, quality: "maj" },
      { roman: "IV", offset: 5, quality: "maj" },
      { roman: "V", offset: 7, quality: "maj" },
      { roman: "I", offset: 0, quality: "maj" },
    ],
    groove: "Boom-chuck",
    rhythm: "Bass D · Bass D U",
    focus: "Land on the root or 3rd on beat one, then connect with two or three scale notes.",
  },
  country: {
    name: "Country",
    promise: "Build melodic fills around familiar chord movement.",
    color: "Lift and resolution",
    defaultRoot: 7,
    scaleName: "Major pentatonic",
    scaleIntervals: [0, 2, 4, 7, 9],
    scaleDegrees: ["1", "2", "3", "5", "6"],
    progression: [
      { roman: "I", offset: 0, quality: "maj" },
      { roman: "V", offset: 7, quality: "maj" },
      { roman: "vi", offset: 9, quality: "min" },
      { roman: "IV", offset: 5, quality: "maj" },
    ],
    groove: "Train beat",
    rhythm: "D · D U · U D U",
    focus: "Target the major 3rd, use the 6th for sweetness, and leave room for the vocal.",
  },
};

export const CAGED_SHAPES = [
  { name: "C shape", roots: "A and B strings", anchor: "Root under fingers 3 and 1", scale: "Major pentatonic position 4", range: [0, 4] as const, lesson: "See the chord tones inside the compact major-pentatonic pocket around the shape." },
  { name: "A shape", roots: "A string", anchor: "Root under finger 1", scale: "Major pentatonic position 5", range: [2, 6] as const, lesson: "Keep the root on string 5 visible while the scale extends on both sides." },
  { name: "G shape", roots: "Low E, G, and high e strings", anchor: "Roots frame the shape", scale: "Major pentatonic position 1", range: [4, 8] as const, lesson: "Use the wide chord outline as landmarks; do not force a full grip." },
  { name: "E shape", roots: "Low E and high e strings", anchor: "Root under the barre", scale: "Major pentatonic position 2", range: [7, 11] as const, lesson: "Connect the familiar root-6 barre chord to the scale notes surrounding it." },
  { name: "D shape", roots: "D and B strings", anchor: "Root on string 4", scale: "Major pentatonic position 3", range: [9, 13] as const, lesson: "Use the upper-string triad as a landing zone for melodic fills." },
] as const;

export const POSITION_RANGES = [
  [0, 4],
  [3, 7],
  [5, 9],
  [7, 11],
  [9, 13],
] as const;

export const STRING_TUNING = [
  { label: "e", midi: 64 },
  { label: "B", midi: 59 },
  { label: "G", midi: 55 },
  { label: "D", midi: 50 },
  { label: "A", midi: 45 },
  { label: "E", midi: 40 },
] as const;

export function noteName(index: number) {
  return NOTES[((index % 12) + 12) % 12];
}

export function chordName(root: number, chord: PracticeChord) {
  const base = noteName(root + chord.offset);
  if (chord.quality === "min") return `${base}m`;
  if (chord.quality === "dom7") return `${base}7`;
  return base;
}

export function chordIntervals(quality: ChordQuality) {
  if (quality === "min") return [0, 3, 7];
  if (quality === "dom7") return [0, 4, 7, 10];
  return [0, 4, 7];
}

export function guidedSteps(style: StylePath, minutes: number) {
  const steps = [
    { minutes: 2, title: "Tune in", detail: `Play the root, 3rd, and 5th of ${noteName(style.defaultRoot)} slowly.` },
    { minutes: 4, title: "Lock the groove", detail: `${style.groove}: ${style.rhythm}. Keep the motion relaxed.` },
    { minutes: 4, title: "Land on the change", detail: style.focus },
    { minutes: 5, title: "Connect two areas", detail: `Move between adjacent ${style.scaleName} positions without stopping.` },
    { minutes: 5, title: "Make a take", detail: "Record one short chorus, keep one observation, and stop while it still feels focused." },
    { minutes: 10, title: "Song transfer", detail: "Apply the same target-note idea to a progression from your song notebook." },
  ];

  let used = 0;
  return steps.filter((step) => {
    if (used >= minutes) return false;
    used += step.minutes;
    return true;
  }).map((step, index, selected) => index === selected.length - 1 && used > minutes ? { ...step, minutes: Math.max(2, step.minutes - (used - minutes)) } : step);
}
