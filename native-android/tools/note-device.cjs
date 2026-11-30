// Briefly owns ADB 5038. Never fall back to the shared ADB 5037.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");

const root = path.resolve(__dirname, "..");
const serial = "280858a469217ece";
const model = "SM-N960N";
const adbPort = "5038";
const usbFilter = "briefly-wifi-only-no-usb";
const packageName = "com.briefly.preview";
const action = process.argv[2] || "status";
const allowed = new Set(["status", "connect", "install", "open"]);
if (!allowed.has(action)) throw new Error(`Allowed actions: ${[...allowed].join(", ")}`);

const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
  (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Android", "Sdk"));
const adb = sdk && path.join(sdk, "platform-tools", process.platform === "win32" ? "adb.exe" : "adb");
const env = {
  ...process.env,
  ADB_SERVER_SOCKET: `tcp:127.0.0.1:${adbPort}`,
  ANDROID_ADB_SERVER_PORT: adbPort,
  ADB_MDNS_AUTO_CONNECT: "0",
  ADB_LOCAL_TRANSPORT_MAX_PORT: "0",
};

function runAdb(args, timeout = 10000) {
  if (!adb || !fs.existsSync(adb)) throw new Error("Set ANDROID_HOME to the installed Android SDK.");
  const result = spawnSync(adb, ["-P", adbPort, ...args], {
    cwd: root, env, encoding: "utf8", timeout, windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`${result.error?.message || result.stderr || result.stdout}\nOnly this client request was stopped; no ADB server was restarted.`);
  }
  return result.stdout.trim();
}

function getEndpoint() {
  const configFile = path.join(root, ".local", "note-device.json");
  const configured = fs.existsSync(configFile) ? JSON.parse(fs.readFileSync(configFile, "utf8")).endpoint : undefined;
  const endpoint = process.env.BRIEFLY_NOTE_ENDPOINT || configured;
  const [host, port] = (endpoint || "").split(":");
  if (!host || net.isIP(host) !== 4 || port !== "5556") {
    throw new Error("Set BRIEFLY_NOTE_ENDPOINT to the Note's Wi-Fi IPv4:5556, or save endpoint in .local/note-device.json. No other device will be selected.");
  }
  return endpoint;
}

function connectNote() {
  const endpoint = getEndpoint();
  // An unmatched USB serial excludes all USB transports from this Wi-Fi-only server.
  runAdb(["--one-device", usbFilter, "start-server"]);
  console.log(runAdb(["connect", endpoint]));
  const device = (args, timeout) => runAdb(["-s", endpoint, ...args], timeout);
  const actualModel = device(["shell", "getprop", "ro.product.model"]);
  const actualSerial = device(["shell", "getprop", "ro.serialno"]);
  if (actualModel !== model || actualSerial !== serial) {
    throw new Error(`Device identity mismatch (${actualModel}, ${actualSerial}). No install, reverse, or launch was performed.`);
  }
  console.log(`Note9 verified. ADB=${adbPort}, endpoint=${endpoint}`);
  return device;
}


try {
  const device = connectNote();
  if (action === "status") {
    console.log(device(["get-state"]));
    console.log(device(["reverse", "--list"]));
  } else if (action === "install") {
    const apk = path.join(root, "app/build/outputs/apk/preview/app-preview.apk");
    if (!fs.existsSync(apk)) throw new Error("Build :app:assemblePreview first.");
    console.log(device(["install", "-r", apk], 120000));
  } else if (action === "open") {
    console.log(device(["shell", "am", "start", "-n", packageName + "/kr.briefly.app.MainActivity"]));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
