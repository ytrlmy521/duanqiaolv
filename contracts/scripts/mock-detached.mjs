import net from "node:net";
import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const HOST = "127.0.0.1";
const PORT = 4010;
const SPEC_PATH = path.resolve(process.cwd(), "openapi.yaml");
const STARTUP_TIMEOUT_MS = 15000;
const POLL_INTERVAL_MS = 250;

await assertSpecExists();
await assertPortFree();

const childPid = await launchPrism();
const ready = await waitForReadiness();

if (!ready) {
  await terminate(childPid);
  process.exitCode = 1;
  console.error(`Prism mock did not become ready on port ${PORT} within ${STARTUP_TIMEOUT_MS}ms.`);
} else {
  console.log(`Prism mock started on port ${PORT} (launcher pid: ${childPid})`);
}

async function launchPrism() {
  if (process.platform === "win32") {
    return startOnWindows();
  }

  return startOnUnix();
}

function startOnUnix() {
  const child = spawn(
    "npm",
    ["exec", "--", "prism", "mock", "openapi.yaml", "--port", String(PORT), "--host", "0.0.0.0"],
    {
      cwd: process.cwd(),
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    },
  );

  child.unref();
  return child.pid;
}

async function startOnWindows() {
  const psCommand = [
    "$proc = Start-Process -FilePath 'npm.cmd'",
    "-ArgumentList @('exec','--','prism','mock','openapi.yaml','--port','4010','--host','0.0.0.0')",
    `-WorkingDirectory '${escapePowerShellLiteral(process.cwd())}'`,
    "-WindowStyle Hidden",
    "-PassThru",
    ";",
    "Write-Output $proc.Id",
  ].join(" ");

  const child = spawn("powershell.exe", ["-NoProfile", "-Command", psCommand], {
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  const stdout = [];
  const stderr = [];

  child.stdout.on("data", (chunk) => {
    stdout.push(chunk);
  });

  child.stderr.on("data", (chunk) => {
    stderr.push(chunk);
  });

  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", resolve);
  });

  if (exitCode !== 0) {
    const errorText = Buffer.concat(stderr).toString("utf8").trim();
    throw new Error(errorText || `PowerShell launcher exited with code ${exitCode}.`);
  }

  const pidText = Buffer.concat(stdout).toString("utf8").trim();
  const pid = Number.parseInt(pidText, 10);

  if (!Number.isInteger(pid) || pid <= 0) {
    throw new Error(`Could not parse launcher pid from PowerShell output: ${pidText}`);
  }

  return pid;
}

function escapePowerShellLiteral(value) {
  return value.replace(/'/g, "''");
}

async function assertSpecExists() {
  try {
    await access(SPEC_PATH);
  } catch {
    console.error(`Missing required spec: ${SPEC_PATH}`);
    process.exit(1);
  }
}

async function assertPortFree() {
  if (await isPortReady()) {
    console.error(`Port ${PORT} is already in use.`);
    process.exit(1);
  }
}

async function waitForReadiness() {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (await isPortReady()) {
      return true;
    }

    await delay(POLL_INTERVAL_MS);
  }

  return false;
}

async function isPortReady() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port: PORT });

    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });

    socket.once("error", () => {
      resolve(false);
    });
  });
}

async function terminate(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return;
  }

  if (process.platform === "win32") {
    const killer = spawn("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });

    await new Promise((resolve) => {
      killer.once("close", resolve);
      killer.once("error", resolve);
    });
    return;
  }

  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    return;
  }
}

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
