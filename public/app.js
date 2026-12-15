const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const savedCount = document.getElementById("saved-count");
const errorBox = document.getElementById("error");

let jobs = [];
let savedIds = new Set();

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function row(job, button) {
  const li = document.createElement("li");
  const info = document.createElement("div");
  info.append(
    el("div", "job-title", job.title),
    el("div", "job-meta", `${job.company} · ${job.location}`),
    el("span", "stipend", `Rs ${job.stipend.toLocaleString("en-IN")} / month`),
  );
  li.append(info, button);
  return li;
}

function button(label, onClick, { disabled = false, className = "" } = {}) {
  const b = document.createElement("button");
  b.textContent = label;
  b.disabled = disabled;
  b.className = className;
  b.addEventListener("click", onClick);
  return b;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = !message;
}

// Calls the API; on failure shows the server's error message and returns null.
async function api(path, options) {
  try {
    const res = await fetch(path, options);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? `Request failed (${res.status})`);
    }
    showError("");
    return res.status === 204 ? true : await res.json();
  } catch (err) {
    showError(err.message);
    return null;
  }
}

function renderJobs() {
  list.innerHTML = "";
  for (const job of jobs) {
    const isSaved = savedIds.has(job.id);
    list.append(row(job, button(isSaved ? "Saved" : "Save", () => save(job.id), { disabled: isSaved })));
  }
}

function renderSaved(savedJobs) {
  savedIds = new Set(savedJobs.map((j) => j.id));
  savedList.innerHTML = "";
  for (const job of savedJobs) savedList.append(row(job, button("Remove", () => remove(job.id), { className: "remove" })));
  savedEmpty.hidden = savedJobs.length > 0;
  savedCount.textContent = savedJobs.length;
  renderJobs();
}

async function loadJobs(query = "") {
  const result = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
  if (result) {
    jobs = result;
    renderJobs();
  }
}

async function loadSaved() {
  const result = await api("/api/saved");
  if (result) renderSaved(result);
}

async function save(jobId) {
  const ok = await api("/api/saved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
  if (ok) await loadSaved();
}

async function remove(jobId) {
  const ok = await api(`/api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  if (ok) await loadSaved();
}

search.addEventListener("input", () => loadJobs(search.value));
loadJobs();
loadSaved();
