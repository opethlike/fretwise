# Build Fretwise for macOS

From the repository root on an Apple Silicon Mac with Node.js 22.13 or newer, run:

```sh
npm ci
npm run desktop:pack
npm run desktop:verify
```

The build writes `release/mac-arm64/Fretwise.app` and signs it locally. The verification command opens a temporary test profile, checks all seven pages and closes the app. Quit any running Fretwise instance first so its local port is available.

Open the resulting app to practice. To copy it into your Applications folder, run `npm run desktop:install`. If an installation already exists, the installer stops. To replace it deliberately, use `npm run desktop:install -- --replace`. This source build uses an ad-hoc signature. Apple notarization is outside this build.

The app serves its bundled pages from `127.0.0.1:47831`. Notes and recordings use your local Electron profile. Microphone permission is requested when you start recording or enter the pitch drill and start listening.
