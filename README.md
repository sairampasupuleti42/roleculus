# roleculus

> **Stop guessing whether a job is worth applying to.** Paste a URL, paste your
> resume, and let a local LLM tell you — in seconds, on your own machine, with
> no data ever leaving your laptop.

`roleculus` is a private, self-hosted job-fit analyzer. It scrapes real job
postings from the big portals, distills them into structured data, and asks a
local Ollama model: *"How well does this candidate match this role, and what
should they highlight?"*

---

## Why it exists

Job hunting is a numbers game stacked against you:

- Every posting is written in marketing fluff.
- Every JD buries the 3 requirements that actually matter under 20 that don't.
- ChatGPT-style tools want your resume on someone else's server.

`roleculus` flips that. The scraping, the parsing, the LLM — all of it runs on
your machine. Your resume never touches the cloud.

---

## How it works

Playwright can't run inside a browser tab, so the project is split in two:

```
roleculus/
├── server/   Node.js + Express + Playwright   ← scraping + LLM proxy
└── client/   React + TypeScript + Vite        ← the UI you actually use
```

The data flow:

```
  ┌──────────┐   URLs    ┌──────────────┐   HTML   ┌─────────────┐
  │  React   │──────────▶│   Express    │─────────▶│ Job portal  │
  │    UI    │           │ + Playwright │◀─────────│  (LI/etc)   │
  └────┬─────┘           └──────┬───────┘          └─────────────┘
       │                        │ structured job
       │                        ▼
       │                 ┌──────────────┐
       │  analysis JSON  │    Ollama    │
       └◀────────────────│  (llama3.1)  │
                         └──────────────┘
```

The React UI **never** talks to Ollama directly. The server orchestrates
everything: it drives Playwright to scrape the portals, normalizes the result
into a clean job object (title, company, location, skills, experience,
description), then forwards that plus your resume to Ollama for the verdict.

---

## Supported portals

| Portal        | Status                                  |
| ------------- | --------------------------------------- |
| LinkedIn      | yes                                     |
| Indeed        | yes                                     |
| Naukri        | yes                                     |
| Anything else | falls back to a generic extractor       |

Adding a new one is a ~50-line file — see [Adding a new portal](#adding-a-new-portal).

---

## Prerequisites

1. **Node.js 18+**
2. **[Ollama](https://ollama.com)** running locally on `http://127.0.0.1:11434`:
   ```powershell
   ollama serve
   ollama pull llama3.1
   ```

That's it. No API keys, no accounts, no telemetry.

---

## Setup

```powershell
# install everything (one-time)
cd server; npm install; npx playwright install chromium; cd ..
cd client; npm install; cd ..
```

## Run

Open two terminals:

```powershell
# terminal 1 — the brains
cd server; npm run dev

# terminal 2 — the face
cd client; npm run dev
```

Then open whatever URL Vite prints (usually <http://localhost:5173>).

---

## Usage

1. Paste your resume text (or just a skills list) in the **left** panel.
2. Paste one or more job posting URLs in the **right** panel — one per line.
   Mix portals freely.
3. Hit **Analyze Jobs**.
4. For each URL you get back:
   - A **match score**
   - The **skills you have** that the role wants
   - The **gaps** worth addressing
   - **Recommendations** on what to emphasize in your application

Re-run it as often as you like — it's your laptop, your rules.

---

## Adding a new portal

Drop a file under `server/src/scraper/portals/` exporting two functions:

```js
export function matches(url) { /* return true if this portal handles it */ }
export async function extract(page) { /* return a structured job object */ }
```

Register it in `server/src/scraper/index.js` and you're done. The existing
`linkedin.js`, `indeed.js`, and `naukri.js` are the reference implementations.

---

## Project layout

```
client/src
├── App.tsx              top-level layout
├── api/client.ts        thin fetch wrapper around the server
├── components/          ResumePanel, UrlInput, JobCard, AnalysisPanel, ...
└── utils/               resume parsing + error helpers

server/src
├── index.js             Express entry point
├── llm/client.js        talks to Ollama
├── resume/              resume loading + parsing
└── scraper/
    ├── index.js         portal dispatcher
    ├── normalize.js     scrubs HTML → clean job object
    └── portals/         one file per supported site
```

---

## Roadmap-ish

Not promises, just things that would be fun:

- Batch mode: feed it a CSV of URLs and get a ranked spreadsheet back.
- Cover-letter draft generation per job.
- A "why this score?" explainer that cites lines from the JD.
- Pluggable LLM backends (LM Studio, llama.cpp server, etc).

PRs welcome. Issues even more welcome.
