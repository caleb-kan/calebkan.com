import { readFile } from "node:fs/promises";

export const workerDirectory = ".cloudflare/output/v1/workers/default";
export const publicDirectory = `${workerDirectory}/assets`;

export async function readWorkerConfig() {
  return JSON.parse(
    await readFile(`${workerDirectory}/worker.config.json`, "utf8"),
  );
}
