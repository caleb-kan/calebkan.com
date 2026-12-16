import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "calebkan-com",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-09-21",
    workersDev: true,
    domains: ["www.calebkan.com", "calebkan.com"],
    env: {
      ASSETS: bindings.assets(),
      GITHUB_TOKEN: bindings.secret(),
      SPOTIFY_CLIENT_ID: bindings.secret(),
      SPOTIFY_CLIENT_SECRET: bindings.secret(),
      SPOTIFY_REFRESH_TOKEN: bindings.secret(),
    },
    assets: {
      runWorkerFirst: true,
      htmlHandling: "none",
      notFoundHandling: "none",
    },
    observability: { enabled: true, redactQueryString: true },
  },
});
