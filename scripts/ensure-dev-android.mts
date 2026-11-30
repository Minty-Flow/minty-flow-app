#!/usr/bin/env node
// `pnpm build:release` leaves android/ set to the real app. The everyday scripts
// run this first, so they can never build or install over it.
import { execSync } from "node:child_process";
import fs from "node:fs";

const GRADLE = "android/app/build.gradle";
const DEV_ID = "applicationId 'com.mintyflow.tracker.dev'";

if (!fs.existsSync(GRADLE) || !fs.readFileSync(GRADLE, "utf8").includes(DEV_ID)) {
  console.log("android/ is not the dev app: regenerating it.");
  execSync("expo prebuild --clean --platform android", {
    stdio: "inherit",
    env: { ...process.env, APP_VARIANT: "development" },
  });
}
