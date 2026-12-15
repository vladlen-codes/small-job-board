// Reading and filtering the jobs. Pure functions, so they are easy to test.
import { readFile } from "node:fs/promises";

export async function loadJobs(path = new URL("../jobs.json", import.meta.url)) {
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw);
}

// searchJobs lives in public/ so the page can use it too (for the GitHub Pages version).
export { searchJobs } from "../public/search.js";

export function findJob(jobs, id) {
  return jobs.find((j) => j.id === id) ?? null;
}
