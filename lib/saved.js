// Saved jobs, kept as a list of job ids in a JSON file on the server.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_SAVED_PATH = fileURLToPath(new URL("../data/saved.json", import.meta.url));

/** Adds an id to the end of the list, unless it is already there. Returns a new list. */
export function addId(ids, id) {
  return ids.includes(id) ? ids : [...ids, id];
}

/** Removes an id from the list. Returns a new list. */
export function removeId(ids, id) {
  return ids.filter((x) => x !== id);
}

/**
 * A store for saved job ids, backed by one JSON file.
 * A missing file means nothing is saved yet. Changes run one at a time, so two
 * requests at once cannot overwrite each other, and each write goes to a temp
 * file first and is then renamed, so a crash mid-write cannot leave half a file.
 */
export function createSavedStore(path = DEFAULT_SAVED_PATH) {
  let queue = Promise.resolve();

  async function read() {
    try {
      const ids = JSON.parse(await readFile(path, "utf8"));
      return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
    } catch (err) {
      if (err.code === "ENOENT") return [];
      throw err;
    }
  }

  async function write(ids) {
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    await writeFile(tmp, JSON.stringify(ids, null, 2) + "\n");
    await rename(tmp, path);
  }

  // Runs change(ids) after any change already in progress, and saves the result.
  function update(change) {
    const next = queue.then(async () => {
      const before = await read();
      const after = change(before);
      if (after !== before) await write(after);
      return { before, after };
    });
    queue = next.catch(() => {}); // one failed write must not block the next
    return next;
  }

  return {
    list: read,
    /** Returns true if the id was newly saved, false if it was already saved. */
    async add(id) {
      const { before, after } = await update((ids) => addId(ids, id));
      return after.length > before.length;
    },
    /** Returns true if the id was saved and is now removed. */
    async remove(id) {
      const { before, after } = await update((ids) => {
        const next = removeId(ids, id);
        return next.length === ids.length ? ids : next;
      });
      return after.length < before.length;
    },
  };
}
