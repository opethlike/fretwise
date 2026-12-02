import { access, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";

const execFileAsync = promisify(execFile);
const projectRoot = path.resolve(import.meta.dirname, "..");
const sourceApp = path.join(projectRoot, "release", "mac-arm64", "Fretwise.app");
const installDirectory = path.join(os.homedir(), "Applications");
const installedApp = path.join(installDirectory, "Fretwise.app");
const replaceExisting = process.argv.includes("--replace");

await access(sourceApp);
await mkdir(installDirectory, { recursive: true });

const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "fretwise-local-install-"));
const stagedApp = path.join(temporaryDirectory, "Fretwise.app");
const previousApp = path.join(temporaryDirectory, "Previous Fretwise.app");
let movedPreviousApp = false;
let installedNewApp = false;

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

try {
  await execFileAsync("ditto", ["--noextattr", "--norsrc", sourceApp, stagedApp]);
  await execFileAsync("xattr", ["-cr", stagedApp]);
  await execFileAsync("codesign", ["--force", "--deep", "--sign", "-", stagedApp]);
  await execFileAsync("codesign", ["--verify", "--deep", "--strict", stagedApp]);

  if (await exists(installedApp)) {
    if (!replaceExisting) throw new Error(`${installedApp} already exists. Re-run with --replace to update it.`);
    await rename(installedApp, previousApp);
    movedPreviousApp = true;
  }

  await rename(stagedApp, installedApp);
  installedNewApp = true;
  await execFileAsync("codesign", ["--verify", "--deep", "--strict", installedApp]);
  console.log(`Installed the ad-hoc signed Fretwise app at ${installedApp}`);
} catch (error) {
  if (installedNewApp && await exists(installedApp)) await rm(installedApp, { recursive: true, force: true });
  if (movedPreviousApp && await exists(previousApp)) await rename(previousApp, installedApp);
  throw error;
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
