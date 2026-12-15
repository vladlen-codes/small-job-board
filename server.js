// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const MAX_BODY_BYTES = 10_000;

// URL path -> file in public/. A fixed list, so no other file can be read.
const PAGE_FILES = {
  "/": "index.html",
  "/app.js": "app.js",
  "/backends.js": "backends.js",
  "/search.js": "search.js",
};

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// An error that should reach the client as-is, with its status code.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, "Request body is too large");
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
}

function decodePathPart(part) {
  try {
    return decodeURIComponent(part);
  } catch {
    throw new HttpError(400, "Bad job id in the URL");
  }
}

/** The saved jobs, in the order they were saved. Ids no longer in jobs.json are skipped. */
async function savedJobs(store) {
  const [ids, jobs] = await Promise.all([store.list(), loadJobs()]);
  return ids.map((id) => findJob(jobs, id)).filter(Boolean);
}

/**
 * @param {object} [options]
 * @param {string} [options.savedPath] JSON file for saved jobs (tests pass a temp file).
 */
export function createApp({ savedPath = process.env.SAVED_FILE } = {}) {
  const saved = createSavedStore(savedPath);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (url.pathname === "/api/saved") {
        if (req.method === "GET") return sendJson(res, 200, await savedJobs(saved));
        if (req.method === "POST") {
          const body = await readJsonBody(req);
          const jobId = body?.jobId;
          if (typeof jobId !== "string" || !jobId) throw new HttpError(400, 'Send { "jobId": "..." }');
          const job = findJob(await loadJobs(), jobId);
          if (!job) throw new HttpError(404, `No job with id "${jobId}"`);
          const added = await saved.add(jobId);
          return sendJson(res, added ? 201 : 200, job);
        }
      }

      const match = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && match) {
        const jobId = decodePathPart(match[1]);
        if (!findJob(await loadJobs(), jobId)) throw new HttpError(404, `No job with id "${jobId}"`);
        await saved.remove(jobId); // removing a job that is not saved is fine: it is not saved either way
        res.writeHead(204);
        return res.end();
      }

      const file = PAGE_FILES[url.pathname];
      if (req.method === "GET" && file) {
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
