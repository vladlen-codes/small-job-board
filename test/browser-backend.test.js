// The GitHub Pages version keeps saved jobs in localStorage. These tests run its
// backend in Node with a fake localStorage and a fetch that serves jobs.json.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { browserBackend } from "../public/backends.js";

const realFetch = globalThis.fetch;
before(async () => {
  const jobsJson = await readFile(new URL("../jobs.json", import.meta.url), "utf8");
  globalThis.fetch = async () => new Response(jobsJson, { headers: { "content-type": "application/json" } });
});
after(() => {
  globalThis.fetch = realFetch;
});

function fakeStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

test("saves, keeps one copy, lists in order and removes", async () => {
  const backend = browserBackend(fakeStorage());
  assert.deepEqual(await backend.listSaved(), []);
  assert.equal((await backend.save("j2")).company, "Kite Learning");
  await backend.save("j1");
  await backend.save("j2");
  assert.deepEqual((await backend.listSaved()).map((j) => j.id), ["j2", "j1"]);
  await backend.remove("j2");
  assert.deepEqual((await backend.listSaved()).map((j) => j.id), ["j1"]);
});

test("an unknown job id is a clear error", async () => {
  const backend = browserBackend(fakeStorage());
  await assert.rejects(backend.save("nope"), /No job with id "nope"/);
  await assert.rejects(backend.remove("nope"), /No job with id "nope"/);
});

test("saved jobs survive a reload (a new backend on the same storage)", async () => {
  const storage = fakeStorage();
  await browserBackend(storage).save("j4");
  assert.deepEqual((await browserBackend(storage).listSaved()).map((j) => j.id), ["j4"]);
});

test("broken storage data is read as nothing saved", async () => {
  const storage = fakeStorage();
  storage.setItem("savedJobIds", "not json");
  assert.deepEqual(await browserBackend(storage).listSaved(), []);
});

test("search works the same as on the server", async () => {
  const jobs = await browserBackend(fakeStorage()).listJobs("REMOTE");
  assert.deepEqual(jobs.map((j) => j.id), ["j1", "j3", "j6", "j8"]);
});
