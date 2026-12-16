import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import test from "node:test";
import { parseEnv } from "node:util";
import { publicDirectory, readWorkerConfig } from "./build-output";

test("the build and runtime tests use one Cloudflare toolchain", async () => {
  const { packages } = JSON.parse(await readFile("package-lock.json", "utf8"));
  assert.equal(
    packages[""].devDependencies.miniflare,
    packages["node_modules/@cloudflare/vite-plugin"].dependencies.miniflare,
  );
  for (const name of ["miniflare", "workerd"]) {
    const path = `node_modules/${name}`;
    assert.deepEqual(
      Object.keys(packages).filter((key) => key.endsWith(path)),
      [path],
    );
  }
});

test("only browser assets are published, with no source files or credentials", async () => {
  const entries = await readdir(publicDirectory, {
    recursive: true,
    withFileTypes: true,
  });
  const files = entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) =>
      relative(publicDirectory, join(entry.parentPath, entry.name)).replaceAll(
        sep,
        "/",
      ),
    );
  for (const file of files) {
    assert.match(
      file,
      /^(?:index\.html|callback\.html|theme-boot\.js|favicon\/favicon\.png|assets\/[\w-]+\.(?:js|css|png))$/,
    );
  }
  assert.ok(files.includes("favicon/favicon.png"));
});

test("the deployable Worker preserves routing, secrets, and log redaction", async () => {
  const config = await readWorkerConfig();
  assert.equal(config.name, "calebkan-com");
  assert.deepEqual(config.domains, ["www.calebkan.com", "calebkan.com"]);
  assert.equal(config.workersDev, true);
  assert.equal(config.assets.runWorkerFirst, true);
  assert.equal(config.assets.htmlHandling, "none");
  assert.equal(config.assets.notFoundHandling, "none");
  assert.equal(config.observability.redactQueryString, true);
  const secrets = Object.keys(
    parseEnv(await readFile(".dev.vars.example", "utf8")),
  );
  assert.deepEqual(
    Object.keys(config.env).sort(),
    ["ASSETS", ...secrets].sort(),
  );
  assert.equal(config.env.ASSETS.type, "assets");
  for (const name of secrets) {
    assert.equal(config.env[name].type, "secret", name);
    assert.deepEqual(Object.keys(config.env[name]), ["type"], name);
  }
});

test("prerendered content, metadata, and synchronous boot survive the build", async () => {
  const html = await readFile(`${publicDirectory}/index.html`, "utf8");
  assert.match(html, /<h1 id="page-title" tabindex="-1">Caleb Kan<\/h1>/);
  assert.match(html, /href="mailto:calebkan1106@gmail.com"/);
  assert.match(html, /aria-label="Dark mode" aria-pressed="true"/);
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/www.calebkan.com\/"/,
  );
  assert.doesNotMatch(html, /Content-Security-Policy|content-security-policy/);
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com|<style/);
  assert.match(html, /<svg[^>]+data-icon="github"/);
  assert.doesNotMatch(
    html,
    /unsafe-inline|unsafe-eval|nonce-|localhost|@vite|\/src\//,
  );
  assert.match(html, /<script src="\/theme-boot.js"><\/script>/);
  assert.ok(html.indexOf("/theme-boot.js") < html.indexOf('rel="stylesheet"'));
  assert.ok(
    html.lastIndexOf('rel="stylesheet"') < html.indexOf('type="module"'),
  );
  assert.match(html, /<section[^>]+id="spotify-card"[^>]+hidden=""/);
});

test("callback uses same-origin compiled assets and no executable inline code", async () => {
  const html = await readFile(`${publicDirectory}/callback.html`, "utf8");
  assert.doesNotMatch(
    html,
    /Content-Security-Policy|content-security-policy|nonce-/,
  );
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.ok(html.indexOf('name="referrer"') < html.indexOf("<link"));
  assert.doesNotMatch(html, /<style|unsafe-inline/);
  for (const match of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.equal(match[1].trim(), "");
  }
  assert.match(html, /src="\/assets\/callback-[\w-]+\.js"/);
});
