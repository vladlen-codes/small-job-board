# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

## Saved jobs

### What I built

- A **Save** button on each job. Once a job is saved its button reads "Saved" and is disabled.
- A **Saved jobs** list under the job list, in the order the jobs were saved. Each saved job has a **Remove** button.
- The API:

  | Request | Result |
  | --- | --- |
  | `GET /api/saved` | `200`, the saved jobs as full job objects |
  | `POST /api/saved` with `{ "jobId": "j1" }` | `201` when newly saved, `200` when it was already saved (still one copy) |
  | `DELETE /api/saved/j1` | `204`, also when the job was not saved |

  An unknown job id gets a `404` with `{ "error": "No job with id \"...\"" }`. A body with no `jobId` or invalid JSON gets a `400`. Neither one crashes the server.
- Saved jobs are kept in `data/saved.json`, so they stay saved after a page reload or a server restart. The folder is created on the first save, and it is in `.gitignore`. To use another file, set `SAVED_FILE`.

Files: `lib/saved.js` (the store), the new routes in `server.js`, `public/` (the page; `backends.js` is where it gets its data), and `test/saved.test.js`, `test/api.test.js` and `test/browser-backend.test.js`.

### Run it

```
npm start      # then open http://localhost:3000
npm test       # all tests: the starter's, plus 21 new ones
```

The API tests start the real server on a free port with a temporary saved file, so they never touch `data/saved.json`.

### On GitHub Pages

GitHub Pages only hosts static files, so the Node server can't run there. The page works without it:
`public/backends.js` first checks whether `api/saved` answers with JSON. If it does, the page uses the
server. If not, it reads `jobs.json` directly and keeps saved job ids in the browser's `localStorage`,
and a note on the page says so. Both ways keep one copy per job and give the same error for an unknown id.

To publish: in the GitHub repository go to **Settings → Pages**, choose **Deploy from a branch**, branch
`main`, folder `/ (root)`. There is no build step: GitHub serves the repo as it is, the root `index.html`
sends visitors to `public/`, and the page reads `../jobs.json`. Pages is the live demo; the server with its
JSON file is what the brief asks for, and it is what `npm start` runs.

### One decision: save only the job ids

The file holds a list of ids such as `["j2", "j5"]`, not copies of the jobs. `GET /api/saved` looks each id up in `jobs.json` when it is called. A saved job therefore always shows its current title and stipend. If a job is removed from `jobs.json`, it drops out of the saved list rather than showing stale data. The cost is reading `jobs.json` on each request, which is fine at this size.

A second, smaller choice: changes to the file run one at a time, and each write goes to a temp file that is then renamed. Two quick clicks therefore can't overwrite each other, and a crash can't leave a half-written file. One test fires 12 saves at once to check this.

### What I would do next

- **Saved jobs per user.** For now everyone shares one list. This needs sign-in, or at least an anonymous id in a cookie, with the file keyed by user.
- **A database** (SQLite would be enough) once there are many users. One JSON file rewritten on every change does not scale.
- **Browser tests** for the page, for example with Playwright. At the moment the page is tested by hand and only the API and store have automated tests.
- **Faster button feedback:** update the button straight away and roll back if the request fails.

### Use of AI tools

I used Claude Code (an AI coding assistant) to help write this feature: the store, the routes, the page changes, the tests and a first draft of this section. I reviewed and ran all of it. What I changed: _(fill in before submitting)_.
