import { existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const metroUrl = process.env.STOCKZEO_IOS_METRO_URL || "http://127.0.0.1:8081";
const devClientUrl =
  process.env.STOCKZEO_IOS_DEV_CLIENT_URL ||
  `exp+stockzeo-ios://expo-development-client/?url=${encodeURIComponent(metroUrl)}`;
const screenshotPath =
  process.env.STOCKZEO_IOS_SCREENSHOT_PATH ||
  path.join(tmpdir(), `stockzeo-ios-login-${Date.now()}.png`);
const waitMs = Number(process.env.STOCKZEO_IOS_SIM_WAIT_MS || 8000);

try {
  await assertMetroReachable(metroUrl);

  const deviceId = process.env.STOCKZEO_IOS_SIMULATOR_ID || getBootedSimulatorId();
  if (!deviceId) {
    throw new Error(
      "No booted iOS simulator found. Boot one or set STOCKZEO_IOS_SIMULATOR_ID.",
    );
  }

  runXcrun(["simctl", "openurl", deviceId, devClientUrl], "open the StockZeo dev client URL");
  await sleep(waitMs);
  runXcrun(["simctl", "io", deviceId, "screenshot", screenshotPath], "capture a simulator screenshot");
  assertPngScreenshot(screenshotPath);

  console.log("PASS Metro is reachable");
  console.log(`PASS Opened dev client URL on simulator ${deviceId}`);
  console.log(`PASS Captured simulator screenshot: ${screenshotPath}`);
  console.log(
    "Inspect the screenshot and confirm it shows the native StockZeo login screen without a redbox.",
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

async function assertMetroReachable(url) {
  try {
    const response = await fetch(url, { method: "HEAD" });
    if (response.status >= 500) {
      throw new Error(`Metro returned HTTP ${response.status}.`);
    }
  } catch (error) {
    throw new Error(
      `Metro is not reachable at ${url}. Start Expo first, for example: npm --prefix "apps/ios" start. ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

function getBootedSimulatorId() {
  const result = runXcrun(["simctl", "list", "devices", "booted", "--json"], "list booted simulators");
  const parsed = JSON.parse(result.stdout || "{}");

  for (const devices of Object.values(parsed.devices ?? {})) {
    const booted = devices.find((device) => device?.state === "Booted" && device?.udid);
    if (booted) return booted.udid;
  }

  return "";
}

function runXcrun(args, label) {
  const result = spawnSync("xcrun", args, {
    encoding: "utf8",
    env: {
      ...process.env,
      DEVELOPER_DIR: process.env.DEVELOPER_DIR || "/Applications/Xcode.app/Contents/Developer",
    },
  });

  if (result.status !== 0) {
    throw new Error(
      `Could not ${label}. ${result.stderr || result.stdout || `xcrun exited ${result.status}`}`,
    );
  }

  return result;
}

function assertPngScreenshot(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`Simulator screenshot was not created at ${filePath}.`);
  }

  const stats = statSync(filePath);
  if (stats.size < 10_000) {
    throw new Error(`Simulator screenshot at ${filePath} is unexpectedly small.`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
