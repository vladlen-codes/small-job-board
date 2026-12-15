import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

let server;
let base;
let savedPath;

before(async () => {
  savedPath = join(await mkdtemp(join(tmpdir(), "api-test-")), "saved.json");
  server = createApp({ savedPath });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

// Each test starts with nothing saved.
beforeEach(() => rm(savedPath, { force: true }));

function save(jobId) {
  return fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
}

async function savedIds() {
  const res = await fetch(`${base}/api/saved`);
  assert.equal(res.status, 200);
  return (await res.json()).map((j) => j.id);
}

test("GET /api/saved is empty at first", async () => {
  assert.deepEqual(await savedIds(), []);
});

test("POST /api/saved saves a job and returns it", async () => {
  const res = await save("j2");
  assert.equal(res.status, 201);
  assert.equal((await res.json()).company, "Kite Learning");
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("GET /api/saved returns full jobs, in the order they were saved", async () => {
  await save("j5");
  await save("j1");
  const res = await fetch(`${base}/api/saved`);
  const jobs = await res.json();
  assert.deepEqual(jobs.map((j) => j.id), ["j5", "j1"]);
  assert.ok(jobs.every((j) => j.title && j.company));
});

test("saving the same job twice keeps one copy", async () => {
  assert.equal((await save("j1")).status, 201);
  assert.equal((await save("j1")).status, 200);
  assert.deepEqual(await savedIds(), ["j1"]);
});

test("saving an unknown job id is a 404 with a clear error", async () => {
  const res = await save("nope");
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /No job with id "nope"/);
  assert.deepEqual(await savedIds(), []);
});

test("a body without a jobId, or that is not JSON, is a 400", async () => {
  for (const body of ["{}", '{"jobId": 5}', "null", "not json"]) {
    const res = await fetch(`${base}/api/saved`, { method: "POST", body });
    assert.equal(res.status, 400, `body: ${body}`);
    assert.ok((await res.json()).error);
  }
});

test("DELETE /api/saved/:jobId removes the job", async () => {
  await save("j1");
  await save("j2");
  const res = await fetch(`${base}/api/saved/j1`, { method: "DELETE" });
  assert.equal(res.status, 204);
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("deleting a job that is not saved is fine; an unknown id is a 404", async () => {
  assert.equal((await fetch(`${base}/api/saved/j3`, { method: "DELETE" })).status, 204);
  const res = await fetch(`${base}/api/saved/nope`, { method: "DELETE" });
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /nope/);
  assert.equal((await fetch(`${base}/api/saved/%E0`, { method: "DELETE" })).status, 400);
});

test("saved jobs survive a server restart", async () => {
  await save("j4");
  const restarted = createApp({ savedPath });
  await new Promise((resolve) => restarted.listen(0, resolve));
  try {
    const res = await fetch(`http://localhost:${restarted.address().port}/api/saved`);
    assert.deepEqual((await res.json()).map((j) => j.id), ["j4"]);
  } finally {
    await new Promise((resolve) => restarted.close(resolve));
  }
});
