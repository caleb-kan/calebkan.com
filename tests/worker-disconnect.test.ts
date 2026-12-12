import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { Socket } from "node:net";
import test from "node:test";
import {
  convertV4MiniflareOptions,
  Miniflare,
  Response as WorkerResponse,
} from "miniflare";

const calendar = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [{ date: "2026-09-21", contributionCount: 3 }],
            },
          ],
        },
      },
    },
  },
};

for (const api of ["github-contributions", "now-playing"]) {
  test(
    `${api} survives the client disconnecting during a shared refresh`,
    { timeout: 15000 },
    async (t) => {
      const config = JSON.parse(
        await readFile("dist/calebkan_com/wrangler.json", "utf8"),
      );
      let refreshes = 0;
      const client = new Socket();
      t.after(() => {
        client.destroy();
      });
      const runtime = new Miniflare(
        convertV4MiniflareOptions({
          cf: false,
          scriptPath: "dist/calebkan_com/index.js",
          modules: true,
          compatibilityDate: config.compatibility_date,
          unsafeDirectSockets: [{ host: "127.0.0.1", port: 0 }],
          bindings: {
            GITHUB_TOKEN: "test",
            SPOTIFY_CLIENT_ID: "test",
            SPOTIFY_CLIENT_SECRET: "test",
            SPOTIFY_REFRESH_TOKEN: "test",
          },
          outboundService: async (request) => {
            if (request.url.endsWith("/currently-playing"))
              return new WorkerResponse(null, { status: 204 });
            refreshes++;
            if (refreshes === 1) {
              client.resetAndDestroy();
              await disconnected;
            }
            return WorkerResponse.json(
              api === "github-contributions"
                ? calendar
                : { access_token: "test", expires_in: 3600 },
            );
          },
        }),
      );
      t.after(() => runtime.dispose());
      // The dev proxy can finish a request even after the client disconnects.
      const url = new URL(`/api/${api}`, await runtime.unsafeGetDirectURL());
      const disconnected = once(client, "close", { signal: t.signal });
      client.connect(Number(url.port), url.hostname);
      client.write(`GET ${url.pathname} HTTP/1.1\r\nHost: ${url.host}\r\n\r\n`);
      await disconnected;
      const response = await fetch(url, { signal: t.signal });
      assert.equal(response.status, 200);
      assert.deepEqual(
        await response.json(),
        api === "github-contributions"
          ? { contributions: [{ date: "2026-09-21", count: 3 }] }
          : { isPlaying: false },
      );
      assert.equal(refreshes, 1);
    },
  );
}
