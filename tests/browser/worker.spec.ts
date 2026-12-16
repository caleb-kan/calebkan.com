import { expect, test } from "@playwright/test";

test("production asset boundary rejects source, credentials, and unknown paths", async ({
  request,
}) => {
  for (const path of [
    "/.dev.vars",
    "/.env",
    "/src/app.tsx",
    "/worker/index.ts",
    "/api/types.ts",
    "/shared/spotify.ts",
    "/package.json",
    "/wrangler.jsonc",
    "/cloudflare.config.ts",
    "/.cloudflare/output/v1/workers/default/worker.config.json",
    "/bundle/index.js",
    "/unknown-page",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(response.headers()["x-content-type-options"], path).toBe("nosniff");
  }
  for (const path of [
    "/",
    "/index.html",
    "/callback.html",
    "/favicon/favicon.png",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const policy = response.headers()["content-security-policy"];
    if (path === "/favicon/favicon.png") {
      expect(policy, path).toBe("frame-ancestors 'none'");
    } else {
      expect(policy, path).toMatch(/script-src 'self' 'nonce-[\w-]+'/);
      expect(policy, path).toContain("frame-ancestors 'none'");
    }
    expect(response.headers()["x-frame-options"], path).toBe("DENY");
  }
});

test("production API routes retain method restrictions and CORS", async ({
  request,
}) => {
  for (const path of ["/api/github-contributions", "/api/now-playing"]) {
    const response = await request.post(path);
    expect(response.status()).toBe(405);
    expect(response.headers()["allow"]).toBe("GET");
    expect(response.headers()["access-control-allow-origin"]).toBe(
      "https://www.calebkan.com",
    );
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(await response.json()).toEqual({ error: "Method not allowed" });
  }
});
