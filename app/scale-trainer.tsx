"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FretwiseHeader } from "./fretwise-header";

const NOTES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;
const STRING_TUNING = [
  { label: "e", midi: 64 },
  { label: "B", midi: 59 },
  { label: "G", midi: 55 },
  { label: "D", midi: 50 },
  { label: "A", midi: 45 },
  { label: "E", midi: 40 },
] as const;

type Family = "major" | "minor" | "blues" | "dorian" | "mixolydian" | "phrygian" | "lydian";
type Quality = "maj" | "min" | "dom7" | "dim";
type Mode = "explore" | "shapes" | "trainer" | "improv";
type LabelMode = "notes" | "degrees" | "both" | "hidden";
type AudioStatus = "idle" | "ready" | "blocked" | "unsupported";

type SynthVoice = {
  midi: number;
  delay?: number;
  gain?: number;
};

type ScaleDefinition = {
  name: string;
  shortName: string;
  intervals: number[];
  degrees: string[];
  family: Family;
  character: string;
  use: string;
  focus: string;
};

type ProgressionChord = {
  roman: string;
  offset: number;
  quality: Quality;
};

type Progression = {
  name: string;
  feel: string;
  chords: ProgressionChord[];
};

type ChordVoicing = {
  frets: (number | "x")[];
  shape: string;
};

const SCALES: Record<string, ScaleDefinition> = {
  major: {
    name: "Major scale",
    shortName: "Major",
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: ["1", "2", "3", "4", "5", "6", "7"],
    family: "major",
    character: "Open, resolved and familiar",
    use: "Country, bluegrass, pop, rock melodies and major-key solos.",
    focus: "Hear how the 3rd defines the major sound. Resolve phrases to 1 or 3.",
  },
  naturalMinor: {
    name: "Natural minor scale",
    shortName: "Natural minor",
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: ["1", "2", "♭3", "4", "5", "♭6", "♭7"],
    family: "minor",
    character: "Dark, direct and cinematic",
    use: "Rock, metal, blues-rock and minor-key songwriting.",
    focus: "Lean on the ♭3, then contrast it with the stable root and 5th.",
  },
  minorPentatonic: {
    name: "Minor pentatonic",
    shortName: "Minor pentatonic",
    intervals: [0, 3, 5, 7, 10],
    degrees: ["1", "♭3", "4", "5", "♭7"],
    family: "minor",
    character: "Punchy, vocal and forgiving",
    use: "Blues, classic rock, metal, country-rock and lead vocabulary.",
    focus: "Use short phrases, leave space, and land on chord tones when the chord changes.",
  },
  majorPentatonic: {
    name: "Major pentatonic",
    shortName: "Major pentatonic",
    intervals: [0, 2, 4, 7, 9],
    degrees: ["1", "2", "3", "5", "6"],
    family: "major",
    character: "Bright, rootsy and melodic",
    use: "Country, bluegrass, southern rock, soul and major-key fills.",
    focus: "Target 3 over the I chord and 6 for a sweet country color.",
  },
  blues: {
    name: "Blues scale",
    shortName: "Blues",
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: ["1", "♭3", "4", "♭5", "5", "♭7"],
    family: "blues",
    character: "Tense, gritty and expressive",
    use: "Blues, blues-rock, heavy rock and expressive fills.",
    focus: "Treat the ♭5 as motion, not home. Slide or bend through it toward 4 or 5.",
  },
  dorian: {
    name: "Dorian mode",
    shortName: "Dorian",
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degrees: ["1", "2", "♭3", "4", "5", "6", "♭7"],
    family: "dorian",
    character: "Minor with lift and momentum",
    use: "Jam-rock, funk, blues fusion and minor grooves with a major IV chord.",
    focus: "The natural 6 is the signature. Hear it against the minor 3rd.",
  },
  mixolydian: {
    name: "Mixolydian mode",
    shortName: "Mixolydian",
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degrees: ["1", "2", "3", "4", "5", "6", "♭7"],
    family: "mixolydian",
    character: "Major, loose and rootsy",
    use: "Classic rock, southern rock, country and dominant chord jams.",
    focus: "The ♭7 supplies the swagger. Resolve it down to 6 or up to the root.",
  },
  harmonicMinor: {
    name: "Harmonic minor",
    shortName: "Harmonic minor",
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: ["1", "2", "♭3", "4", "5", "♭6", "7"],
    family: "minor",
    character: "Dramatic, tense and neoclassical",
    use: "Metal, classical-influenced rock and minor progressions with a major V chord.",
    focus: "The raised 7 pulls hard to the root. Use that half-step resolution deliberately.",
  },
  phrygian: {
    name: "Phrygian mode",
    shortName: "Phrygian",
    intervals: [0, 1, 3, 5, 7, 8, 10],
    degrees: ["1", "♭2", "♭3", "4", "5", "♭6", "♭7"],
    family: "phrygian",
    character: "Heavy, close and confrontational",
    use: "Metal riffs, dark improvising and low-string pedal-tone ideas.",
    focus: "The ♭2 is the identity note. Rub it against the root, then release.",
  },
  lydian: {
    name: "Lydian mode",
    shortName: "Lydian",
    intervals: [0, 2, 4, 6, 7, 9, 11],
    degrees: ["1", "2", "3", "♯4", "5", "6", "7"],
    family: "lydian",
    character: "Bright, floating and expansive",
    use: "Atmospheric rock, soundtrack colors and major-key vamps.",
    focus: "Let the ♯4 hover over the I chord before settling to 5.",
  },
};

const PROGRESSIONS: Record<Family, Progression[]> = {
  major: [
    { name: "The songwriter", feel: "A universal four-chord loop", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "vi", offset: 9, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Three-chord drive", feel: "Rock, country and bluegrass foundation", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Turnaround", feel: "Classic doo-wop and country movement", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "vi", offset: 9, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Major cadence", feel: "Strong forward motion into home", chords: [{ roman: "ii", offset: 2, quality: "min" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Pop lift", feel: "Starts from the relative minor and opens up", chords: [{ roman: "vi", offset: 9, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Nashville rise", feel: "Bright country motion with a strong turnaround", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Borrowed shadow", feel: "Major rock with one emotional minor turn", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "iii", offset: 4, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "iv", offset: 5, quality: "min" }] },
    { name: "Roots anthem", feel: "A spacious I–♭VII–IV rock cadence", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Axis reverse", feel: "A familiar loop that begins on the IV chord", chords: [{ roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "vi", offset: 9, quality: "min" }] },
    { name: "Bluegrass circle", feel: "Simple tonic movement for runs and fills", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Soul walk", feel: "Smooth movement through iii and vi", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "iii", offset: 4, quality: "min" }, { roman: "vi", offset: 9, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Open chorus", feel: "Starts wide and resolves through the relative minor", chords: [{ roman: "IV", offset: 5, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "iii", offset: 4, quality: "min" }, { roman: "vi", offset: 9, quality: "min" }] },
  ],
  minor: [
    { name: "Heavy descent", feel: "Dark rock and metal movement", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Minor home base", feel: "Simple loop for hearing the scale", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "iv", offset: 5, quality: "min" }, { roman: "v", offset: 7, quality: "min" }, { roman: "iv", offset: 5, quality: "min" }] },
    { name: "Wide-screen minor", feel: "Cinematic and melodic", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Minor lift", feel: "Great for longer rock phrases", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "iv", offset: 5, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "♭III", offset: 3, quality: "maj" }] },
    { name: "Tension and release", feel: "A dramatic minor cadence with a major V", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "iv", offset: 5, quality: "min" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Arena minor", feel: "Big rock movement with an open ending", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Dark resolve", feel: "Classical tension built around the dominant", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "iv", offset: 5, quality: "min" }] },
    { name: "Minor climb", feel: "Steady upward energy for melodic leads", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "v", offset: 7, quality: "min" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Metal pedal", feel: "A tight root-to-♭II riff progression", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Gothic arch", feel: "Dark minor motion with a dramatic V chord", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "iv", offset: 5, quality: "min" }, { roman: "V", offset: 7, quality: "maj" }] },
    { name: "Relative release", feel: "Opens from minor into its relative-major colors", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Night drive", feel: "A descending loop that ends with dominant tension", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "iv", offset: 5, quality: "min" }, { roman: "V", offset: 7, quality: "maj" }] },
  ],
  blues: [
    { name: "Twelve-bar core", feel: "The essential blues movement", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }, { roman: "V7", offset: 7, quality: "dom7" }] },
    { name: "Quick change", feel: "Moves to IV right away", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }] },
    { name: "Blues turnaround", feel: "Builds tension back to the top", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "VI7", offset: 9, quality: "dom7" }, { roman: "II7", offset: 2, quality: "dom7" }, { roman: "V7", offset: 7, quality: "dom7" }] },
    { name: "Slow blues", feel: "Long spaces for bends and vocal phrasing", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }] },
    { name: "Backdoor blues", feel: "A greasy ♭VII move into the IV chord", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "♭VII7", offset: 10, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }] },
    { name: "Minor blues color", feel: "Minor home chord with dominant tension", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "i", offset: 0, quality: "min" }, { roman: "V7", offset: 7, quality: "dom7" }] },
    { name: "Eight-bar blues", feel: "A compact form that turns through V and IV", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "V7", offset: 7, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "I7", offset: 0, quality: "dom7" }] },
    { name: "Rock-and-roll push", feel: "Direct IV-to-V energy for driving solos", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "V7", offset: 7, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }] },
    { name: "Minor turnaround", feel: "A darker blues cadence into the V chord", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VI7", offset: 8, quality: "dom7" }, { roman: "V7", offset: 7, quality: "dom7" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Gospel blues", feel: "A bright IV move followed by a softer ii chord", chords: [{ roman: "I7", offset: 0, quality: "dom7" }, { roman: "IV7", offset: 5, quality: "dom7" }, { roman: "ii", offset: 2, quality: "min" }, { roman: "V7", offset: 7, quality: "dom7" }] },
  ],
  dorian: [
    { name: "Dorian pulse", feel: "The defining minor-to-major-IV vamp", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Open road", feel: "A wider modal rock loop", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Modal return", feel: "Leaves space for longer lines", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Funk orbit", feel: "A tight i–IV–♭VII groove", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Sixth in the light", feel: "Keeps the Dorian IV chord front and center", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Modal climb", feel: "An ascending line with a strong return", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "ii", offset: 2, quality: "min" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Dorian release", feel: "Moves through ♭VII before settling home", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Minor funk climb", feel: "A compact i–ii–IV modal rise", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "ii", offset: 2, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Festival jam", feel: "Wide major chords over a minor center", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Reverse vamp", feel: "Begins on IV and falls back toward home", chords: [{ roman: "IV", offset: 5, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
  ],
  mixolydian: [
    { name: "Classic rock loop", feel: "The defining I–♭VII–IV sound", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Southern motion", feel: "Big, rootsy chord movement", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "v", offset: 7, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Rolling dominant", feel: "A loose loop for major pentatonic ideas", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Double plagal", feel: "Two falling moves that point back home", chords: [{ roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Country dominant", feel: "A bright I–IV loop with a ♭VII turn", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Riff machine", feel: "A descending loop built for low-string riffs", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Dominant bounce", feel: "Alternates home and ♭VII before opening to IV", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Plagal wheel", feel: "Cycles through IV and ♭VII around the tonic", chords: [{ roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }] },
    { name: "Modal country", feel: "Minor-v color inside a major roots progression", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "v", offset: 7, quality: "min" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Back to one", feel: "A ♭VII opening that resolves through IV", chords: [{ roman: "♭VII", offset: 10, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "IV", offset: 5, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
  ],
  phrygian: [
    { name: "Phrygian gravity", feel: "The signature root-to-♭II clash", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }] },
    { name: "Dark circuit", feel: "Heavy modal movement", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Low-string march", feel: "A blunt, riff-friendly descent", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭II", offset: 1, quality: "maj" }] },
    { name: "Spanish tension", feel: "A dramatic ♭II–i cadence", chords: [{ roman: "♭II", offset: 1, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Phrygian climb", feel: "Rises through ♭II and ♭III before returning", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭II", offset: 1, quality: "maj" }] },
    { name: "Desert descent", feel: "Falls through ♭VI into the signature ♭II", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭VI", offset: 8, quality: "maj" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }] },
    { name: "Dark staircase", feel: "Climbs to ♭III before dropping through ♭VII", chords: [{ roman: "i", offset: 0, quality: "min" }, { roman: "♭II", offset: 1, quality: "maj" }, { roman: "♭III", offset: 3, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }] },
    { name: "Gate and return", feel: "A broad ♭II–♭VII cadence back to the root", chords: [{ roman: "♭II", offset: 1, quality: "maj" }, { roman: "♭VII", offset: 10, quality: "maj" }, { roman: "i", offset: 0, quality: "min" }, { roman: "i", offset: 0, quality: "min" }] },
  ],
  lydian: [
    { name: "Lydian horizon", feel: "The defining major I-to-II lift", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }] },
    { name: "Floating major", feel: "Keeps the #4 color in the air", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "vii", offset: 11, quality: "min" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Skyline", feel: "A wide I–II–V movement", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }] },
    { name: "Glass elevator", feel: "An ascending major-color loop", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "iii", offset: 4, quality: "min" }, { roman: "II", offset: 2, quality: "maj" }] },
    { name: "Open atmosphere", feel: "Slow harmonic movement for spacious melodies", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Lydian current", feel: "Moves through v while preserving the bright II chord", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "v", offset: 7, quality: "min" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Sunlit climb", feel: "Rises through iii before the signature II chord", chords: [{ roman: "I", offset: 0, quality: "maj" }, { roman: "iii", offset: 4, quality: "min" }, { roman: "II", offset: 2, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }] },
    { name: "Above the tonic", feel: "Begins on II and circles back through V", chords: [{ roman: "II", offset: 2, quality: "maj" }, { roman: "I", offset: 0, quality: "maj" }, { roman: "V", offset: 7, quality: "maj" }, { roman: "II", offset: 2, quality: "maj" }] },
  ],
};

const PROGRESSION_COUNT = Object.values(PROGRESSIONS).reduce((total, family) => total + family.length, 0);

const MODE_COPY: Record<Mode, { eyebrow: string; title: string; instruction: string }> = {
  explore: { eyebrow: "Map the sound", title: "Explore the neck", instruction: "Click any scale tone to hear it. Switch the labels to connect note names with scale degrees." },
  shapes: { eyebrow: "Build muscle memory", title: "Connect the positions", instruction: "Choose a position, play it up and down, then finish every run on the highlighted root." },
  trainer: { eyebrow: "Know where you are", title: "Find the target notes", instruction: "The labels disappear. Find every requested note in the visible fret range by ear and position." },
  improv: { eyebrow: "Make it musical", title: "Play over the changes", instruction: "Start the progression. Chord tones glow on the neck as each chord arrives—use them as landing notes." },
};

const POSITION_OFFSETS = [0, 2, 4, 7, 9];
const CHORD_STRING_MIDI = [40, 45, 50, 55, 59, 64];
const CHORD_STRING_NAMES = ["E", "A", "D", "G", "B", "e"];

const VOICING_FRETS: Record<Exclude<Quality, "dim">, (number | "x")[][]> = {
  maj: [
    ["x", 3, 2, 0, 1, 0], ["x", 4, 6, 6, 6, 4], ["x", "x", 0, 2, 3, 2], ["x", 6, 8, 8, 8, 6],
    [0, 2, 2, 1, 0, 0], [1, 3, 3, 2, 1, 1], [2, 4, 4, 3, 2, 2], [3, 2, 0, 0, 0, 3],
    [4, 6, 6, 5, 4, 4], ["x", 0, 2, 2, 2, 0], ["x", 1, 3, 3, 3, 1], ["x", 2, 4, 4, 4, 2],
  ],
  min: [
    ["x", 3, 5, 5, 4, 3], ["x", 4, 6, 6, 5, 4], ["x", "x", 0, 2, 3, 1], ["x", 6, 8, 8, 7, 6],
    [0, 2, 2, 0, 0, 0], [1, 3, 3, 1, 1, 1], [2, 4, 4, 2, 2, 2], [3, 5, 5, 3, 3, 3],
    [4, 6, 6, 4, 4, 4], ["x", 0, 2, 2, 1, 0], ["x", 1, 3, 3, 2, 1], ["x", 2, 4, 4, 3, 2],
  ],
  dom7: [
    ["x", 3, 2, 3, 1, 0], ["x", 4, 6, 4, 6, 4], ["x", "x", 0, 2, 1, 2], ["x", 6, 8, 6, 8, 6],
    [0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], [2, 4, 2, 3, 2, 2], [3, 2, 0, 0, 0, 1],
    [4, 6, 4, 5, 4, 4], ["x", 0, 2, 0, 2, 0], ["x", 1, 3, 1, 3, 1], ["x", 2, 1, 2, 0, 2],
  ],
};

function ordinal(value: number) {
  if (value % 100 >= 11 && value % 100 <= 13) return `${value}th`;
  if (value % 10 === 1) return `${value}st`;
  if (value % 10 === 2) return `${value}nd`;
  if (value % 10 === 3) return `${value}rd`;
  return `${value}th`;
}

function getChordVoicing(rootIndex: number, quality: Quality): ChordVoicing {
  if (quality === "dim") {
    let rootFret = ((rootIndex - 9) % 12 + 12) % 12;
    if (rootFret < 2) rootFret += 12;
    return {
      frets: ["x", rootFret, rootFret + 1, rootFret - 1, rootFret + 1, "x"],
      shape: `${ordinal(rootFret)}-fret diminished shape`,
    };
  }

  const frets = VOICING_FRETS[quality][rootIndex];
  const hasOpenString = frets.includes(0);
  if (hasOpenString) return { frets, shape: "Open-position voicing" };
  const rootStringIndex = frets[0] === "x" ? 1 : 0;
  const rootFret = frets[rootStringIndex] as number;
  return {
    frets,
    shape: `${ordinal(rootFret)}-fret ${rootStringIndex === 0 ? "6th" : "5th"}-string barre`,
  };
}

function getBarreChordVoicings(rootIndex: number, quality: Quality): ChordVoicing[] {
  if (quality === "dim") return [getChordVoicing(rootIndex, quality)];

  const root6Fret = ((rootIndex - 4 + 11) % 12) + 1;
  const root5Fret = ((rootIndex - 9 + 11) % 12) + 1;
  const root6Shapes: Record<Exclude<Quality, "dim">, number[]> = {
    maj: [0, 2, 2, 1, 0, 0],
    min: [0, 2, 2, 0, 0, 0],
    dom7: [0, 2, 0, 1, 0, 0],
  };
  const root5Shapes: Record<Exclude<Quality, "dim">, (number | "x")[]> = {
    maj: ["x", 0, 2, 2, 2, 0],
    min: ["x", 0, 2, 2, 1, 0],
    dom7: ["x", 0, 2, 0, 2, 0],
  };

  const makeVoicing = (useRoot6: boolean): ChordVoicing => {
    const rootFret = useRoot6 ? root6Fret : root5Fret;
    const offsets = useRoot6 ? root6Shapes[quality] : root5Shapes[quality];
    return {
      frets: offsets.map((offset) => offset === "x" ? offset : rootFret + offset),
      shape: `Root-${useRoot6 ? "6 E" : "5 A"}-shape barre · ${ordinal(rootFret)} fret`,
    };
  };

  return [makeVoicing(true), makeVoicing(false)];
}

function qualityName(quality: Quality) {
  if (quality === "min") return "Minor triad";
  if (quality === "dom7") return "Dominant 7th";
  if (quality === "dim") return "Diminished triad";
  return "Major triad";
}

function qualityFormula(quality: Quality) {
  if (quality === "min") return "1 · ♭3 · 5";
  if (quality === "dom7") return "1 · 3 · 5 · ♭7";
  if (quality === "dim") return "1 · ♭3 · ♭5";
  return "1 · 3 · 5";
}

function ChordDiagram({ voicing, label = "Chord voicing" }: { voicing: ChordVoicing; label?: string }) {
  const numberedFrets = voicing.frets.filter((fret): fret is number => typeof fret === "number" && fret > 0);
  const hasOpenString = voicing.frets.includes(0);
  const baseFret = hasOpenString ? 1 : Math.max(1, Math.min(...numberedFrets));

  return (
    <div className="chord-diagram" aria-label={`${label}: guitar chord fingering ${voicing.frets.join(" ")}`}>
      <div className="chord-markers">
        {voicing.frets.map((fret, index) => <span key={index}>{fret === "x" ? "×" : fret === 0 ? "○" : ""}</span>)}
      </div>
      <div className={`chord-neck ${baseFret === 1 ? "at-nut" : ""}`}>
        {baseFret > 1 && <span className="base-fret">{baseFret}fr</span>}
        {voicing.frets.map((fret, stringIndex) => {
          if (typeof fret !== "number" || fret === 0) return null;
          const relativeFret = fret - baseFret + 1;
          return <i key={stringIndex} className="chord-dot" style={{ left: `${stringIndex * 20}%`, top: `${(relativeFret - 0.5) * 20}%` }} />;
        })}
      </div>
      <div className="chord-string-labels">
        {CHORD_STRING_NAMES.map((string, index) => <span key={`${string}-${index}`}>{string}</span>)}
      </div>
    </div>
  );
}

function noteName(index: number) {
  return NOTES[((index % 12) + 12) % 12];
}

function chordName(root: number, chord: ProgressionChord) {
  const base = noteName(root + chord.offset);
  if (chord.quality === "min") return `${base}m`;
  if (chord.quality === "dom7") return `${base}7`;
  if (chord.quality === "dim") return `${base}°`;
  return base;
}

function chordIntervals(quality: Quality) {
  if (quality === "min") return [0, 3, 7];
  if (quality === "dom7") return [0, 4, 7, 10];
  if (quality === "dim") return [0, 3, 6];
  return [0, 4, 7];
}

function degreeLabel(scale: ScaleDefinition, pitch: number, root: number) {
  const interval = ((pitch - root) % 12 + 12) % 12;
  const index = scale.intervals.indexOf(interval);
  return index >= 0 ? scale.degrees[index] : "";
}

function writeWaveString(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
}

function createWaveUrl(voices: SynthVoice[], duration: number, volume: number) {
  const sampleRate = 44100;
  const latestDelay = Math.max(0, ...voices.map((voice) => voice.delay ?? 0));
  const sampleCount = Math.ceil((duration + latestDelay + 0.08) * sampleRate);
  const dataSize = sampleCount * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeWaveString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeWaveString(view, 8, "WAVE");
  writeWaveString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeWaveString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const voiceScale = 0.72 / Math.max(1, Math.sqrt(voices.length));
  for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
    const time = sampleIndex / sampleRate;
    let mixed = 0;

    voices.forEach((voice) => {
      const localTime = time - (voice.delay ?? 0);
      if (localTime < 0 || localTime > duration) return;
      const frequency = 440 * Math.pow(2, (voice.midi - 69) / 12);
      const attack = Math.min(1, localTime / 0.008);
      const release = Math.min(1, Math.max(0, (duration - localTime) / 0.11));
      const envelope = attack * release * Math.exp(-1.75 * localTime);
      const pluck = Math.sin(2 * Math.PI * frequency * localTime)
        + 0.34 * Math.sin(2 * Math.PI * frequency * 2 * localTime)
        + 0.13 * Math.sin(2 * Math.PI * frequency * 3 * localTime);
      mixed += pluck * envelope * (voice.gain ?? 1) * voiceScale;
    });

    const sample = Math.tanh(mixed * Math.max(0.08, volume) * 1.9);
    view.setInt16(44 + sampleIndex * 2, Math.round(sample * 32767), true);
  }

  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export function ScaleTrainer() {
  const [root, setRoot] = useState(9);
  const [scaleKey, setScaleKey] = useState("minorPentatonic");
  const [mode, setMode] = useState<Mode>("explore");
  const [labels, setLabels] = useState<LabelMode>("notes");
  const [position, setPosition] = useState(0);
  const [progressionIndex, setProgressionIndex] = useState(0);
  const [selectedChordIndex, setSelectedChordIndex] = useState(0);
  const [bpm, setBpm] = useState(84);
  const [volume, setVolume] = useState(0.65);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeChordIndex, setActiveChordIndex] = useState<number | null>(null);
  const [trainerTarget, setTrainerTarget] = useState(9);
  const [trainerFound, setTrainerFound] = useState<string[]>([]);
  const [trainerMiss, setTrainerMiss] = useState<string | null>(null);
  const [trainerRounds, setTrainerRounds] = useState(0);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>("idle");
  const [ready, setReady] = useState(false);
  const mediaRef = useRef<HTMLAudioElement | null>(null);
  const mediaUrlRef = useRef<string | null>(null);

  const scale = SCALES[scaleKey];
  const progressions = PROGRESSIONS[scale.family];
  const progression = progressions[Math.min(progressionIndex, progressions.length - 1)];

  const shapeRanges = useMemo(() => {
    const lowERoot = ((root - 4) % 12 + 12) % 12;
    return POSITION_OFFSETS.map((offset) => {
      let start = lowERoot + offset;
      if (start > 19) start -= 12;
      return [start, Math.min(22, start + 4)] as const;
    });
  }, [root]);

  const visibleFrets = useMemo(() => {
    if (position === 0) return Array.from({ length: 23 }, (_, index) => index);
    const [start, end] = shapeRanges[position - 1];
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [position, shapeRanges]);

  const scalePitches = useMemo(() => scale.intervals.map((interval) => (root + interval) % 12), [root, scale]);
  const scaleNotes = useMemo(() => scalePitches.map(noteName), [scalePitches]);
  const activeChord = !isPlaying || activeChordIndex === null ? null : progression.chords[activeChordIndex];
  const selectedChord = progression.chords[selectedChordIndex] ?? progression.chords[0];
  const selectedChordRoot = (root + selectedChord.offset) % 12;
  const selectedVoicing = getChordVoicing(selectedChordRoot, selectedChord.quality);
  const selectedBarreVoicings = getBarreChordVoicings(selectedChordRoot, selectedChord.quality);
  const firstPlayedString = selectedVoicing.frets.findIndex((fret) => fret !== "x");
  const activeChordPitches = useMemo(() => {
    if (!activeChord) return [];
    const chordRoot = (root + activeChord.offset) % 12;
    return chordIntervals(activeChord.quality).map((interval) => (chordRoot + interval) % 12);
  }, [activeChord, root]);

  const targetLocations = useMemo(() => {
    const locations: string[] = [];
    STRING_TUNING.forEach((string, stringIndex) => {
      visibleFrets.forEach((fret) => {
        if ((string.midi + fret) % 12 === trainerTarget) locations.push(`${stringIndex}-${fret}`);
      });
    });
    return locations;
  }, [trainerTarget, visibleFrets]);

  const trainerComplete = targetLocations.length > 0 && targetLocations.every((location) => trainerFound.includes(location));

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const settings = JSON.parse(localStorage.getItem("fretwise-settings") ?? "{}");
        if (Number.isInteger(settings.root) && settings.root >= 0 && settings.root < 12) setRoot(settings.root);
        if (Object.hasOwn(SCALES, settings.scaleKey)) setScaleKey(settings.scaleKey);
        if (["notes", "degrees", "both", "hidden"].includes(settings.labels)) setLabels(settings.labels);
        if (Number.isFinite(settings.bpm)) setBpm(Math.max(50, Math.min(150, settings.bpm)));
        if (Number.isFinite(settings.volume)) setVolume(settings.volume > 0.01 ? Math.max(0.05, Math.min(1, settings.volume)) : 0.65);
      } catch { /* Use the defaults if storage is unavailable. */ }
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem("fretwise-settings", JSON.stringify({ root, scaleKey, labels, bpm, volume })); } catch { /* Preferences are optional. */ }
  }, [ready, root, scaleKey, labels, bpm, volume]);

  const stopAudio = useCallback(() => {
    const player = mediaRef.current;
    if (!player) return;
    player.pause();
    player.currentTime = 0;
  }, []);

  const playVoices = useCallback(async (voices: SynthVoice[], duration: number, requestedVolume: number) => {
    const player = mediaRef.current;
    if (!player || typeof URL === "undefined" || typeof Blob === "undefined") {
      setAudioStatus("unsupported");
      return false;
    }

    try {
      stopAudio();
      if (mediaUrlRef.current) URL.revokeObjectURL(mediaUrlRef.current);
      const waveUrl = createWaveUrl(voices, duration, requestedVolume);
      mediaUrlRef.current = waveUrl;
      player.src = waveUrl;
      player.currentTime = 0;
      player.onended = () => {
        if (mediaUrlRef.current !== waveUrl) return;
        URL.revokeObjectURL(waveUrl);
        mediaUrlRef.current = null;
        player.removeAttribute("src");
      };
      await player.play();
      setAudioStatus("ready");
      return true;
    } catch {
      setAudioStatus("blocked");
      return false;
    }
  }, [stopAudio]);

  const soundNote = useCallback(async (midi: number) => {
    return playVoices([{ midi }], 0.9, volume);
  }, [playVoices, volume]);

  const soundChord = useCallback(async (chord: ProgressionChord) => {
    const chordRootPitch = (root + chord.offset) % 12;
    const voicing = getChordVoicing(chordRootPitch, chord.quality);
    const voices = voicing.frets.flatMap((fret, stringIndex) => fret === "x" ? [] : [{
      midi: CHORD_STRING_MIDI[stringIndex] + fret,
      delay: stringIndex * 0.045,
      gain: 0.9,
    }]);
    return playVoices(voices, 1.65, volume);
  }, [playVoices, root, volume]);

  const playSoundCheck = useCallback(async () => {
    const audibleVolume = volume > 0.01 ? volume : 0.65;
    if (volume <= 0.01) setVolume(audibleVolume);
    await playVoices([{ midi: 57 }, { midi: 64, delay: 0.32, gain: 0.82 }], 1.05, audibleVolume);
  }, [playVoices, volume]);

  useEffect(() => {
    if (!isPlaying) return;

    let cancelled = false;
    let timer: number | undefined;
    let step = 1;
    const chordDuration = (60000 / bpm) * 4;

    const advance = () => {
      if (cancelled) return;
      const nextIndex = step % progression.chords.length;
      setActiveChordIndex(nextIndex);
      setSelectedChordIndex(nextIndex);
      void soundChord(progression.chords[nextIndex]);
      step += 1;
      timer = window.setTimeout(advance, chordDuration);
    };

    timer = window.setTimeout(advance, chordDuration);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [isPlaying, bpm, progression, soundChord]);

  useEffect(() => () => {
    stopAudio();
    if (mediaUrlRef.current) URL.revokeObjectURL(mediaUrlRef.current);
  }, [stopAudio]);

  function selectScale(nextRoot: number, nextScale: string) {
    selectProgression(0);
    setRoot(nextRoot);
    setScaleKey(nextScale);
    setPosition(0);
    setTrainerTarget(nextRoot);
    setTrainerFound([]);
    setTrainerMiss(null);
  }

  const startTrainerRound = useCallback(() => {
    const candidates = scalePitches.filter((pitch) => pitch !== trainerTarget);
    const next = candidates[Math.floor(Math.random() * candidates.length)] ?? root;
    setTrainerTarget(next);
    setTrainerFound([]);
    setTrainerMiss(null);
    setTrainerRounds((rounds) => rounds + 1);
  }, [root, scalePitches, trainerTarget]);

  function handleFretClick(stringIndex: number, fret: number, midi: number, pitch: number) {
    void soundNote(midi);
    if (mode !== "trainer") return;
    const location = `${stringIndex}-${fret}`;
    if (pitch === trainerTarget) {
      setTrainerFound((found) => found.includes(location) ? found : [...found, location]);
    } else {
      setTrainerMiss(location);
      window.setTimeout(() => setTrainerMiss(null), 420);
    }
  }

  function selectProgression(index: number) {
    setIsPlaying(false);
    stopAudio();
    setActiveChordIndex(null);
    setSelectedChordIndex(0);
    setProgressionIndex(index);
  }

  async function toggleProgression() {
    if (isPlaying) {
      setIsPlaying(false);
      stopAudio();
      return;
    }
    if (volume <= 0.01) setVolume(0.65);
    const started = await soundChord(progression.chords[0]);
    if (!started) return;
    setActiveChordIndex(0);
    setSelectedChordIndex(0);
    setIsPlaying(true);
  }

  const labelsForNote = (pitch: number) => {
    if (mode === "trainer" || labels === "hidden") return "";
    const note = noteName(pitch);
    const degree = degreeLabel(scale, pitch, root);
    if (labels === "degrees") return degree;
    if (labels === "both") return `${note} · ${degree}`;
    return note;
  };

  return (
    <main className="app-shell">
      <FretwiseHeader active="explore" />

      <div className="workspace" id="top">
        <aside className="control-panel">
          <div className="panel-heading">
            <p className="kicker">Build your sound</p>
            <h1>Choose a scale</h1>
            <p>Set the key and sound. Everything else on the page follows.</p>
          </div>

          <div className="control-group two-up">
            <label>
              <span>Root note</span>
              <select value={root} onChange={(event) => selectScale(Number(event.target.value), scaleKey)}>
                {NOTES.map((note, index) => <option key={note} value={index}>{note}</option>)}
              </select>
            </label>
            <label>
              <span>Scale</span>
              <select value={scaleKey} onChange={(event) => selectScale(root, event.target.value)}>
                {Object.entries(SCALES).map(([key, definition]) => <option key={key} value={key}>{definition.shortName}</option>)}
              </select>
            </label>
          </div>

          <div className="scale-summary">
            <div className="scale-monogram">{noteName(root)}</div>
            <div>
              <p>{scale.character}</p>
              <strong>{scaleNotes.join(" · ")}</strong>
            </div>
          </div>
          <details className="why-disclosure compact">
            <summary>Why this works</summary>
            <p>{scale.focus} Those characteristic degrees are what make {noteName(root)} {scale.name} sound different from the neighboring scale choices.</p>
          </details>

          <div className="control-group">
            <div className="control-label-row">
              <span>Fretboard labels</span>
              <small>What do you want to learn?</small>
            </div>
            <div className="segmented four">
              {(["notes", "degrees", "both", "hidden"] as LabelMode[]).map((labelMode) => (
                <button key={labelMode} className={labels === labelMode ? "active" : ""} onClick={() => setLabels(labelMode)}>
                  {labelMode === "notes" ? "Notes" : labelMode === "degrees" ? "Degrees" : labelMode === "both" ? "Both" : "Clean"}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-label-row"><span>Neck view</span><small>{position === 0 ? "All 22 frets" : `Frets ${shapeRanges[position - 1][0]}–${shapeRanges[position - 1][1]}`}</small></div>
            <div className="position-grid">
              <button className={position === 0 ? "active" : ""} onClick={() => setPosition(0)}>Full neck</button>
              {[1, 2, 3, 4, 5].map((shape) => <button key={shape} className={position === shape ? "active" : ""} onClick={() => setPosition(shape)}>Shape {shape}</button>)}
            </div>
          </div>

          <div className="legend-card">
            <div><i className="legend-note root" /> Root note</div>
            <div><i className="legend-note scale" /> Scale tone</div>
            <div><i className="legend-note chord" /> Active chord tone</div>
          </div>

          <div className="tip-card">
            <span className="tip-icon">↗</span>
            <div><strong>Listen before you race</strong><p>Sing the note you expect, then click it. Ear and hand should learn together.</p></div>
          </div>
        </aside>

        <section className="practice-stage">
          <nav className="mode-tabs" aria-label="Practice mode">
            {([
              ["explore", "◉", "Explore"],
              ["shapes", "⌁", "Shapes"],
              ["trainer", "◎", "Note trainer"],
              ["improv", "▶", "Improv"],
            ] as [Mode, string, string][]).map(([modeKey, icon, label]) => (
              <button key={modeKey} className={mode === modeKey ? "active" : ""} aria-pressed={mode === modeKey} onClick={() => { if (modeKey === "trainer" && mode !== "trainer") startTrainerRound(); setMode(modeKey); }}><span>{icon}</span>{label}</button>
            ))}
          </nav>

          <div className="hero-row">
            <div>
              <p className="kicker">{MODE_COPY[mode].eyebrow}</p>
              <h2><em>{noteName(root)}</em> {scale.name}</h2>
              <p>{MODE_COPY[mode].instruction}</p>
            </div>
            <div className="formula-block">
              <span>Scale formula</span>
              <strong>{scale.degrees.join("  ·  ")}</strong>
            </div>
          </div>

          {mode === "trainer" && (
            <div className={`trainer-banner ${trainerComplete ? "complete" : ""}`}>
              <div>
                <span className="trainer-label">Round {Math.max(1, trainerRounds)}</span>
                <strong>{trainerComplete ? "You found them all." : <>Find every <em>{noteName(trainerTarget)}</em></>}</strong>
                <p>{trainerComplete ? "Great neck awareness. Ready for a new target?" : `${trainerFound.length} of ${targetLocations.length} found in this view`}</p>
              </div>
              <button onClick={startTrainerRound}>{trainerComplete ? "Next note" : "New target"}<span>→</span></button>
            </div>
          )}

          <div className="fretboard-card">
            <div className="fretboard-toolbar">
              <div>
                <span className="live-indicator" />
                {mode === "improv" && activeChord ? <>Targeting <strong>{chordName(root, activeChord)}</strong></> : <>Interactive fretboard</>}
              </div>
              <span>{visibleFrets.length} frets in view</span>
            </div>
            <div className="fretboard-scroll">
              <div className={`fretboard ${position === 0 ? "full" : "focused"}`} style={{ "--fret-count": visibleFrets.length } as React.CSSProperties}>
                <div className="fret-number-row">
                  <span />
                  {visibleFrets.map((fret) => <span key={fret}>{fret}</span>)}
                </div>
                {STRING_TUNING.map((string, stringIndex) => (
                  <div className="string-row" key={`${string.label}-${stringIndex}`} style={{ "--string-weight": `${1 + stringIndex * 0.34}px` } as React.CSSProperties}>
                    <span className="string-name">{string.label}</span>
                    {visibleFrets.map((fret) => {
                      const midi = string.midi + fret;
                      const pitch = midi % 12;
                      const isScaleTone = scalePitches.includes(pitch);
                      const isRoot = pitch === root;
                      const isChordTone = mode === "improv" && activeChordPitches.includes(pitch);
                      const location = `${stringIndex}-${fret}`;
                      const isFound = trainerFound.includes(location);
                      const isMiss = trainerMiss === location;
                      const noteText = labelsForNote(pitch);
                      return (
                        <div className={`fret-cell ${fret === 0 ? "open" : ""}`} key={fret}>
                          {isScaleTone && (
                            <button
                              aria-label={`${noteName(pitch)} on ${string.label} string, fret ${fret}`}
                              className={`fret-note ${isRoot ? "root" : ""} ${isChordTone ? "chord-tone" : ""} ${isFound ? "found" : ""} ${isMiss ? "miss" : ""} ${mode === "trainer" ? "trainer-note" : ""}`}
                              onClick={() => handleFretClick(stringIndex, fret, midi, pitch)}
                            >
                              <span>{mode === "trainer" ? (isFound ? noteName(pitch) : "") : noteText}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
                <div className="fret-marker-row">
                  <span />
                  {visibleFrets.map((fret) => <span key={fret}>{[3, 5, 7, 9, 15, 17, 19, 21].includes(fret) ? "•" : fret === 12 ? "••" : ""}</span>)}
                </div>
              </div>
            </div>
            <div className="fretboard-footnote">
              <span>Click a dot to hear that pitch</span>
              <span>{position === 0 ? "Scroll to travel up the neck →" : "Switch shapes to connect the neck →"}</span>
            </div>
          </div>

          <div className="learning-grid">
            <article className="learn-card">
              <p className="kicker">Hear the character</p>
              <h3>{scale.character}</h3>
              <p>{scale.use}</p>
              <div className="focus-line"><span>Target</span><p>{scale.focus}</p></div>
            </article>
            <article className="exercise-card">
              <span className="exercise-count">01</span>
              <div><p className="kicker">Two-minute exercise</p><h3>{mode === "shapes" ? "Connect two shapes" : mode === "improv" ? "One phrase per chord" : "Call and response"}</h3><p>{mode === "shapes" ? "Play Shape 1 up, slide into Shape 2, then return without stopping." : mode === "improv" ? "Play a short phrase, pause, then land on a glowing chord tone after each change." : "Play three notes, pause, and answer with three different notes."}</p></div>
            </article>
          </div>

          <section className="progression-section">
            <div className="section-title-row">
              <div><p className="kicker">Put the scale to work · {PROGRESSION_COUNT} progressions in the library</p><h2>Common progressions in <em>{noteName(root)}</em></h2></div>
              <div className="number-system"><span>Number system</span><strong>{progression.chords.map((chord) => chord.roman).join("  ·  ")}</strong></div>
            </div>

            <div className="progression-layout">
              <div className="progression-list">
                {progressions.map((item, index) => (
                  <button key={item.name} className={progressionIndex === index ? "active" : ""} onClick={() => selectProgression(index)}>
                    <span className="radio-ring"><i /></span>
                    <span><strong>{item.name}</strong><small>{item.chords.map((chord) => chord.roman).join(" – ")}</small></span>
                    <span className="arrow">→</span>
                  </button>
                ))}
              </div>

              <div className="player-card">
                <div className="player-head"><div><span>Practice loop</span><strong>{progression.name}</strong><p>{progression.feel}</p></div><div className={`sound-bars ${isPlaying ? "moving" : ""}`}><i /><i /><i /><i /></div></div>
                <div className="chord-strip">
                  {progression.chords.map((chord, index) => (
                    <button
                      key={`${chord.roman}-${index}`}
                      aria-label={`Show and hear ${chordName(root, chord)}`}
                      className={`${isPlaying && activeChordIndex === index ? "active" : ""} ${selectedChordIndex === index ? "selected" : ""}`}
                      onClick={() => {
                        setIsPlaying(false);
                        setSelectedChordIndex(index);
                        void soundChord(chord);
                      }}
                    >
                      <span>{chord.roman}</span><strong>{chordName(root, chord)}</strong><small>{index + 1}</small>
                    </button>
                  ))}
                </div>
                <div className="transport">
                  <button className="play-button" aria-label={isPlaying ? "Stop progression" : "Play progression"} onClick={toggleProgression}>{isPlaying ? "■" : "▶"}</button>
                  <div className="tempo-control"><label><span>Tempo</span><strong>{bpm} BPM</strong></label><input aria-label="Tempo" type="range" min="50" max="150" value={bpm} onChange={(event) => setBpm(Number(event.target.value))} /></div>
                  <div className="volume-control">
                    <span>◖</span>
                    <input aria-label="Volume" type="range" min="0.05" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
                    <span>◗</span>
                    <button className={`sound-check ${audioStatus}`} onClick={playSoundCheck} aria-label="Play sound check">
                      <i />{audioStatus === "ready" ? "Sound on" : audioStatus === "blocked" ? "Retry sound" : audioStatus === "unsupported" ? "Unavailable" : "Sound check"}
                    </button>
                  </div>
                </div>
                <div className="chord-coach">
                  <div className="chord-coach-head">
                    <div>
                      <span>Chord coach · {selectedChordIndex + 1} of {progression.chords.length}</span>
                      <strong>How to play {chordName(root, selectedChord)}</strong>
                      <p>{selectedChord.roman} in {noteName(root)} · {selectedVoicing.shape}</p>
                    </div>
                    <div className="chord-stepper">
                      <button
                        aria-label="Previous chord"
                        onClick={() => setSelectedChordIndex((selectedChordIndex - 1 + progression.chords.length) % progression.chords.length)}
                      >←</button>
                      <button
                        aria-label="Next chord"
                        onClick={() => setSelectedChordIndex((selectedChordIndex + 1) % progression.chords.length)}
                      >→</button>
                    </div>
                  </div>
                  <div className="chord-coach-body">
                    <div className="chord-voicings">
                      <div className="voicing-option">
                        <span>{selectedVoicing.frets.includes(0) ? "Cowboy / open voicing" : "Current voicing"}</span>
                        <strong>{selectedVoicing.shape}</strong>
                        <ChordDiagram voicing={selectedVoicing} label="Current voicing" />
                      </div>
                      {selectedBarreVoicings.map((voicing, index) => {
                        const optionLabel = voicing.shape.startsWith("Root-6") ? "Root-6 barre option" : voicing.shape.startsWith("Root-5") ? "Root-5 barre option" : "Movable chord option";
                        return (
                          <div className="voicing-option barre-option" key={`${voicing.shape}-${index}`}>
                            <span>{optionLabel}</span>
                            <strong>{voicing.shape}</strong>
                            <ChordDiagram voicing={voicing} label={optionLabel} />
                          </div>
                        );
                      })}
                    </div>
                    <div className="chord-instructions">
                      <div className="chord-identity">
                        <span>{selectedChord.roman}</span>
                        <strong>{chordName(root, selectedChord)}</strong>
                        <small>{qualityName(selectedChord.quality)} · {qualityFormula(selectedChord.quality)}</small>
                      </div>
                      <div className="string-pattern">
                        <span>Low E → high e</span>
                        <strong>{selectedVoicing.frets.map((fret) => fret === "x" ? "×" : fret).join("  ")}</strong>
                      </div>
                      <p>Strum from the <strong>{CHORD_STRING_NAMES[firstPlayedString]} string</strong>. ○ means open, × means mute, and each dot shows a fret to hold.</p>
                      <details className="why-disclosure compact">
                        <summary>Why this works</summary>
                        <p>{selectedChord.quality === "min" ? "The flat 3rd creates the minor sound." : selectedChord.quality === "dom7" ? "The major 3rd and flat 7th create the dominant pull." : "The root, 3rd, and 5th establish a clear major sound."} The open, root-6, and root-5 shapes arrange those same chord tones in different playable neck locations.</p>
                      </details>
                      <button className="hear-chord" onClick={() => void soundChord(selectedChord)}><span>▶</span> Hear this voicing</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </section>
      </div>
      <footer><span>Fretwise</span><p>Learn the shape. Hear the note. Make the change.</p><small>No account. No streaks. Just practice.</small></footer>
      <audio ref={mediaRef} preload="auto" playsInline aria-hidden="true" />
    </main>
  );
}
