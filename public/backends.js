// Where the page gets jobs and keeps saved jobs. Both backends have the same methods.
import { searchJobs } from "./search.js";

/** The Node server's API (npm start). Saved jobs live in a JSON file on the server. */
export const serverBackend = {
  kind: "server",
  listJobs: (query) => request(`api/jobs?q=${encodeURIComponent(query)}`),
  listSaved: () => request("api/saved"),
  save: (jobId) =>
    request("api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId }),
    }),
  remove: (jobId) => request(`api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" }),
};

/**
 * For static hosting such as GitHub Pages, where there is no server: jobs come
 * from ../jobs.json and saved job ids are kept in this browser's localStorage.
 * Behaves like the API: one copy per job, unknown ids are an error.
 */
export function browserBackend(storage = globalThis.localStorage, key = "savedJobIds") {
  let jobsPromise;
  // jobs.json sits next to public/ in the repo, and GitHub Pages serves the repo as it is.
  const allJobs = () => (jobsPromise ??= request(new URL("../jobs.json", import.meta.url)));
  const readIds = () => {
    try {
      const ids = JSON.parse(storage.getItem(key) ?? "[]");
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  };
  const writeIds = (ids) => storage.setItem(key, JSON.stringify(ids));
  const findOrThrow = async (jobId) => {
    const job = (await allJobs()).find((j) => j.id === jobId);
    if (!job) throw new Error(`No job with id "${jobId}"`);
    return job;
  };

  return {
    kind: "browser",
    listJobs: async (query) => searchJobs(await allJobs(), query),
    listSaved: async () => {
      const jobs = await allJobs();
      return readIds().map((id) => jobs.find((j) => j.id === id)).filter(Boolean);
    },
    save: async (jobId) => {
      const job = await findOrThrow(jobId);
      const ids = readIds();
      if (!ids.includes(jobId)) writeIds([...ids, jobId]);
      return job;
    },
    remove: async (jobId) => {
      await findOrThrow(jobId);
      writeIds(readIds().filter((id) => id !== jobId));
      return true;
    },
  };
}

/** Uses the server if it answers with JSON, otherwise the browser backend. */
export async function pickBackend() {
  try {
    const res = await fetch("api/saved");
    if (res.ok && res.headers.get("content-type")?.includes("application/json")) return serverBackend;
  } catch {
    // no server: fall through
  }
  return browserBackend();
}

// fetch that returns parsed JSON (true for 204) or throws with the server's error message.
async function request(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? true : res.json();
}
