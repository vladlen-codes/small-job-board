import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addId, createSavedStore, removeId } from "../lib/saved.js";

async function tempPath() {
  const dir = await mkdtemp(join(tmpdir(), "saved-test-"));
  return join(dir, "nested", "saved.json"); // "nested" checks the folder is created
}

test("addId keeps one copy and the order things were saved in", () => {
  assert.deepEqual(addId([], "j1"), ["j1"]);
  assert.deepEqual(addId(["j1"], "j2"), ["j1", "j2"]);
  assert.deepEqual(addId(["j1", "j2"], "j1"), ["j1", "j2"]);
});

test("removeId removes the id and leaves the others", () => {
  assert.deepEqual(removeId(["j1", "j2", "j3"], "j2"), ["j1", "j3"]);
  assert.deepEqual(removeId(["j1"], "nope"), ["j1"]);
});

test("a store with no file yet has nothing saved", async () => {
  const store = createSavedStore(await tempPath());
  assert.deepEqual(await store.list(), []);
});

test("the store adds, ignores duplicates and removes", async () => {
  const store = createSavedStore(await tempPath());
  assert.equal(await store.add("j1"), true);
  assert.equal(await store.add("j1"), false);
  assert.equal(await store.add("j2"), true);
  assert.deepEqual(await store.list(), ["j1", "j2"]);
  assert.equal(await store.remove("j1"), true);
  assert.equal(await store.remove("j1"), false);
  assert.deepEqual(await store.list(), ["j2"]);
});

test("saved ids are written to the file and read back by a new store", async () => {
  const path = await tempPath();
  await createSavedStore(path).add("j3");
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")), ["j3"]);
  assert.deepEqual(await createSavedStore(path).list(), ["j3"]);
});

test("many saves at once all land in the file, none lost", async () => {
  const path = await tempPath();
  const store = createSavedStore(path);
  const ids = ["j1", "j2", "j3", "j4", "j5", "j6"];
  await Promise.all([...ids, ...ids].map((id) => store.add(id)));
  assert.deepEqual((await store.list()).sort(), ids);
});

test("a file that is not a list of ids is read as empty, not a crash", async () => {
  const path = join(await mkdtemp(join(tmpdir(), "saved-test-")), "saved.json");
  await writeFile(path, '{"not": "a list"}');
  assert.deepEqual(await createSavedStore(path).list(), []);
});
