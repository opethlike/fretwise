import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";

const appBundle = process.env.FRETWISE_APP_BUNDLE
  ? path.resolve(process.env.FRETWISE_APP_BUNDLE)
  : path.resolve(import.meta.dirname, "../release/mac-arm64/Fretwise.app");
const executable = path.join(appBundle, "Contents", "MacOS", "Fretwise");
const execFileAsync = promisify(execFile);
const infoPlist = await readFile(path.join(appBundle, "Contents", "Info.plist"), "utf8");
assert.match(infoPlist, /NSMicrophoneUsageDescription/);
assert.match(infoPlist, /org\.fretwise\.desktop/);
await execFileAsync("codesign", ["--verify", "--deep", "--strict", appBundle]);

const userData = await mkdtemp(path.join(os.tmpdir(), "fretwise-desktop-smoke-"));
const child = spawn(executable, [`--user-data-dir=${userData}`], {
  env: { ...process.env, FRETWISE_DESKTOP_SMOKE: "1" },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
child.stdout.on("data", (chunk) => { output += chunk.toString(); });
child.stderr.on("data", (chunk) => { output += chunk.toString(); });

try {
  const deadline = Date.now() + 25_000;
  while (!output.includes("Fretwise renderer capabilities") && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 250));
  assert.match(output, /Fretwise ready at http:\/\/127\.0\.0\.1:47831/);
  assert.match(output, /Fretwise renderer capabilities \{"webAudio":true,"mediaRecorder":true,"microphone":true,"indexedDb":true,"localStorage":true\}/);

  for (const route of ["/", "/learn", "/train", "/chords", "/band", "/songs", "/review"]) {
    const response = await fetch(`http://127.0.0.1:47831${route}`, { headers: { accept: "text/html" } });
    assert.equal(response.status, 200, `${route} should return 200 from the packaged app`);
    const html = await response.text();
    for (const section of ["Explore", "Learn", "Train", "Chords", "Band", "Songs", "Review"]) assert.match(html, new RegExp(`>${section}<`, "i"));
  }
  const crossOriginResponse = await fetch("http://127.0.0.1:47831/", { headers: { origin: "https://example.com" } });
  assert.equal(crossOriginResponse.status, 403, "the packaged server should reject cross-origin browser requests");
  console.log("Packaged Fretwise.app served all seven routes, exposed the required browser media/storage APIs, and rejected a cross-origin request.");
} finally {
  child.kill("SIGTERM");
  await new Promise((resolve) => child.once("exit", resolve));
  await rm(userData, { recursive: true, force: true });
}
