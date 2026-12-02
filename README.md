# Fretwise

Fretwise is a guitar practice app for exploring scales, hearing chord changes, and keeping a song notebook. Pick a root and scale to see playable notes across the fretboard. Start a progression to hear how the notes fit, or choose a guided practice session in blues, rock, bluegrass, or country.

## Run it locally

Install Node.js 22.13 or newer and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local address printed by Next.js. To try the production version, run `npm run build` followed by `npm start`. Both the browser and Mac app use the same seven practice screens. On Apple Silicon, you can also [build the Mac app](desktop/README.md).

## Practice data

The practice tools work without an account or API key. The app synthesizes backing loops locally. The song notebook, technique notes, and guided plans use browser storage. Saved microphone takes stay in IndexedDB. Each browser profile and the desktop app keep their own records. Clearing that profile’s site data removes its records.

## Contribute

If you have a guitar, [try the pitch coach on the open low E and high E strings](https://github.com/opethlike/fretwise/issues/1) and tell us which notes it displays.

Try a practice exercise on your instrument. If something looks or sounds wrong, open an issue with the route, key, scale or chord, your browser or macOS version, and what you expected. Use a made-up song title for examples. Keep personal notes and recordings private.

To submit a change, fork the repository, create a branch, and run:

```sh
npm run lint
npm run typecheck
npm test
```

The tests build the production site and check the rendered practice screens. Describe what you tried in your pull request. The source is distributed under the [MIT license](LICENSE).
