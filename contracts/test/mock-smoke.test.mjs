import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import net from "node:net";
import { request } from "undici";
import { fileURLToPath } from "node:url";

let proc;
let baseUrl;

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not determine free port")));
        return;
      }

      const { port } = address;
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
    server.on("error", reject);
  });
}

async function waitReady(timeoutMs = 20000) {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const res = await request(`${baseUrl}/me`, {
        headers: { authorization: "Bearer x" },
      });
      if (res.statusCode > 0) {
        await res.body.dump();
        return;
      }
    } catch {
      // Ignore connection errors until Prism is ready.
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error("Prism mock did not become ready in time");
}

beforeAll(async () => {
  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  const cwd = fileURLToPath(new URL("..", import.meta.url));
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;

  proc = spawn(command, ["prism", "mock", "openapi.yaml", "--port", String(port)], {
    cwd,
    shell: process.platform === "win32",
    stdio: "ignore",
  });

  await waitReady();
}, 30000);

afterAll(() => {
  proc?.kill();
});

describe("prism mock smoke", () => {
  it("GET /me returns subject_type + quota", async () => {
    const res = await request(`${baseUrl}/me`, {
      headers: { authorization: "Bearer x" },
    });

    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(body).toHaveProperty("subject_type");
    expect(body).toHaveProperty("quota.free_remaining");
  });

  it("GET /assessments/{id}/status returns progress + dimensions", async () => {
    const res = await request(`${baseUrl}/assessments/as_1/status`, {
      headers: { authorization: "Bearer x" },
    });

    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(body).toHaveProperty("state");
    expect(Array.isArray(body.dimensions)).toBe(true);
  });

  it("GET /assessments/{id}/report returns report_type + disclaimer", async () => {
    const res = await request(`${baseUrl}/assessments/as_1/report`, {
      headers: { authorization: "Bearer x" },
    });

    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(["full", "partial", "unauthentic"]).toContain(body.report_type);
    expect(body).toHaveProperty("disclaimer");
  });
});
