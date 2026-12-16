# English Tense Extractor

A local-first web app that reads an English text, splits it into fragments,
names the grammatical tense of each fragment and places it on a timeline from
**past** through **present** to **future**.

The engine is [WebLLM](https://github.com/mlc-ai/web-llm) running the
**Qwen3 4B** model (`Qwen3-4B-q4f16_1-MLC`) directly in the browser with
WebGPU. There is no backend and no account: the model weights, the WASM runtime
and the text all stay on the user's device. The model loads lazily on the first
click of **Analyze text**; results are forced through grammar-constrained JSON
structured output, validated against the source text, and retried once when a
fragment cannot be mapped back to the input.

---

## Requirements

- **Node.js** `20.19+` or `22.12+` (Node 22 LTS or newer recommended) with npm.
- A current desktop **Chrome** or **Edge** with WebGPU and hardware
  acceleration enabled.
- A graphics adapter with roughly **3.4 GB of available VRAM** for this model.
- About **2.5 GB of free disk space** for the model files.
- Internet access for `npm install` and for downloading the model once.

Python is **not** required for the recommended setup.

---

## Quick start

Run these commands from the project root:

```bash
npm install
npm run model:download
npm run dev
```

Then open the URL printed by Vite (by default
[http://localhost:5173](http://localhost:5173)) in Chrome or Edge.

What you should see:

- If the model is present and WebGPU works, the **Workspace** section appears.
  Paste an English text (or choose **Use an example**) and select **Analyze
  text**. The first run loads the model into GPU memory with a progress bar;
  later runs reuse the same engine.
- If the model is absent, the page shows **Local model not found** with the
  expected folder and download instructions.
- If the browser has no usable WebGPU adapter, a separate notice explains what
  to check.

The model is not shipped with this repository. It must be downloaded into
`models/Qwen3-4B-q4f16_1-MLC/` as described below.

---

## The local model

### Which model?

| | |
|---|---|
| Model ID | `Qwen3-4B-q4f16_1-MLC` |
| Source | [`mlc-ai/Qwen3-4B-q4f16_1-MLC`](https://huggingface.co/mlc-ai/Qwen3-4B-q4f16_1-MLC) |
| Format | MLC / WebLLM prebuilt model |
| Weights | 4-bit quantized |
| Download size | about 2.3 GB (2.1 GiB) of weights plus a 6.6 MB WASM runtime |

**About the `q4f16_1` name:** the `q4` part means the model weights are
quantized to 4 bits. The `f16` part refers to the precision of activations and
computation, **not** to 16-bit weights. It is therefore smaller than a q8
variant and far smaller than full-precision files such as `q0f16`.

### Expected folder

```text
models/
└── Qwen3-4B-q4f16_1-MLC/
    ├── mlc-chat-config.json
    ├── ndarray-cache.json
    ├── params_shard_0.bin
    ├── params_shard_1.bin
    ├── … (74 weight shards in total)
    ├── tensor-cache.json
    ├── tokenizer.json
    ├── tokenizer_config.json
    ├── vocab.json
    ├── merges.txt
    └── Qwen3-4B-q4f16_1_cs1k-webgpu.wasm
```

`Qwen3-4B-q4f16_1_cs1k-webgpu.wasm` is the WebGPU runtime matched to
`@mlc-ai/web-llm` 0.2.89's prebuilt record for this model. It is served from
the same local folder as the weights, so inference needs no network access.
`src/model/modelConfig.test.ts` checks that the runtime file name and source
URL still match the installed WebLLM package.

The files must sit **directly** inside `models/Qwen3-4B-q4f16_1-MLC/`. Do not
add an extra folder level (for example
`models/Qwen3-4B-q4f16_1-MLC/Qwen3-4B-q4f16_1-MLC/`).

The `models/` directory is listed in `.gitignore`; only `models/README.md` is
tracked. Never commit the weights.

### Option A — automatic download (recommended)

```bash
npm run model:download
```

The script downloads the official files from Hugging Face plus the matching
WASM runtime into `models/Qwen3-4B-q4f16_1-MLC/`. It is safe to run again after
an interruption: files that already have the correct size are skipped and only
missing or incomplete files are fetched.

Useful variants:

```bash
# Show which files would be downloaded without downloading them
npm run model:download -- --dry-run

# Re-download every file, even ones that look complete
npm run model:download -- --force
```

### Option B — manual download

Choose either method below and run it from the project root.

**With Git LFS:**

```bash
git lfs install
git clone https://huggingface.co/mlc-ai/Qwen3-4B-q4f16_1-MLC models/Qwen3-4B-q4f16_1-MLC
```

**With the Hugging Face CLI:**

```bash
pip install -U "huggingface_hub[cli]"
hf download mlc-ai/Qwen3-4B-q4f16_1-MLC --local-dir models/Qwen3-4B-q4f16_1-MLC
```

After a manual download, click **Check again** in the app. The check verifies
the metadata, tokenizer files and every weight shard listed in
`ndarray-cache.json`; a missing or wrongly sized file is reported by name.

### How the model is served

- `npm run dev` and `npm run preview` expose the project-level `models/` folder
  at `/models/…`. The readiness check reads the flat paths
  `/models/Qwen3-4B-q4f16_1-MLC/<file>`.
- WebLLM itself expects a Hugging Face style `/resolve/main/` suffix, so the
  engine URL is `/models/Qwen3-4B-q4f16_1-MLC/resolve/main/`. The Vite
  middleware maps that prefix back to the flat local folder (and serves the
  WASM runtime from `/models/Qwen3-4B-q4f16_1-MLC/<runtime>.wasm`).
- During `npm run build` the model is **not** copied into `dist/`; it stays
  outside the bundle and repository history.
- Unknown paths below `/models/` return HTTP 404, so a missing file is never
  mistaken for the app's HTML page.

### How the analysis works

1. **Prompt** (`src/tense/prompt.ts`): a fixed system prompt defines the 12
   allowed tense labels, the rules for finite verb groups and a few examples.
   The user message wraps the input in `<text>` markers. Input is limited to
   `4000` characters and output to `1600` tokens so the request fits the
   model's 4K context window.
2. **Structured output** (`src/tense/analyze.ts`): the chat request sets
   `response_format: { type: 'json_object', schema }`, `temperature: 0`,
   `extra_body: { enable_thinking: false }`. The JSON Schema forces the shape
   `{ "fragments": [{ "text": string, "tense": enum }] }`, so an unknown tense
   label cannot be sampled.
3. **Validation**: every returned fragment must be copied verbatim from the
   input (whitespace and capitalisation differences are tolerated), appear in
   input order and not overlap. The parser maps each fragment to a
   `[start, end)` range in the original text and derives its past / present /
   future family from the label.
4. **Retry**: if a fragment cannot be mapped, the model gets one corrective
   follow-up with its previous answer. A truncated response or an empty
   fragment list produces a clear on-screen error instead of a retry loop.
5. **Rendering**: the timeline groups fragments under Past / Present / Future
   and the source text is shown again with matching colour highlights and
   tense tags.

---

## Building and running

### Development

```bash
npm run dev
```

Starts Vite on [http://localhost:5173](http://localhost:5173) and serves the
local model folder. If the port is busy, Vite picks another one or you can pass
`--port 5174`.

### Production build

```bash
npm run build
```

This type-checks the project and writes the static app to `dist/`. The model
is not included in `dist/`.

### Preview the production build locally

```bash
npm run preview
```

Starts a local static server (by default
[http://localhost:4173](http://localhost:4173)) and serves both `dist/` and
`/models/` from the project root. This is the closest local equivalent of the
production setup.

### Deploying as a static site

Upload the contents of `dist/` to the web root, and make the model available at
the same origin under:

```text
/models/Qwen3-4B-q4f16_1-MLC/<file>
/models/Qwen3-4B-q4f16_1-MLC/resolve/main/<file>   # same files via alias
/models/Qwen3-4B-q4f16_1-MLC/Qwen3-4B-q4f16_1_cs1k-webgpu.wasm
```

For example, copy the downloaded model folder to `dist/models/` on the server
or configure the web server to alias `/models/` to the external model folder.
The static server must support `HEAD` and byte-range requests for large files;
the readiness check uses `HEAD` requests with `Content-Length` to verify the
shards, and WebLLM caches files using range requests.

The `/resolve/main/` alias is required because WebLLM rewrites model URLs to
that shape. On nginx-style servers, rewrite
`/models/Qwen3-4B-q4f16_1-MLC/resolve/main/(.*)` to
`/models/Qwen3-4B-q4f16_1-MLC/$1`. Any other static host can be configured
similarly, or the files can be duplicated under both paths.

### Running fully offline and without a manually started server

Once `dist/` has been built and the model folder is present, the app makes
**no external network requests**. The weights, the WebGPU WASM runtime and the
entered text never leave the machine. The only remaining requirement is a
**local HTTP server**: browsers block ES modules, `fetch`, Cache API and
reliable WebGPU access on `file://`, so opening `dist/index.html` directly does
not work.

That local server does not need internet access, but it must serve both the
app and the model folder and support `HEAD`, `Range`, `Content-Length` and the
`/resolve/main/` alias described above. To move the app to an air-gapped
machine:

1. On a connected machine install dependencies and download the model
   (`npm install`, `npm run model:download`).
2. Run `npm run build`.
3. Copy the project folder (or at least `dist/`, `models/`, `package.json`,
   `vite.config.ts` and `node_modules`) to the offline machine.
4. Start the local server there with `npm run preview` and open
   `http://localhost:4173` in Chrome or Edge with WebGPU.

This still asks the user to start a command, so for a non-technical user the
next step is packaging the same static files into something that can be
launched by double-clicking:

- **Electron desktop app (recommended, most predictable).** The main process
  starts an internal loopback server on `127.0.0.1` (a random port is fine)
  serving `dist/` and `models/`, then opens the app in its own window. Closing
  the window stops the server. Bundle the model in the app resources or copy it
  into user data on first run so no download happens. Electron ships Chromium,
  so WebGPU/WebLLM behave consistently, at the cost of a large installer
  (Chromium plus roughly 2.3 GB of weights) and a separate build for Windows,
  macOS and Linux.
- **Small native launcher (Go/Rust) plus the default browser.** A single
  executable per OS serves `dist/` and `models/` on `127.0.0.1`, opens the
  system browser and exits when done. It is much smaller than Electron, but it
  still relies on an installed Chromium-based browser with WebGPU.
- **Static hosting as a PWA.** Host `dist/` and the model under an HTTPS origin
  and let the browser cache the weights after the first visit. This gives a
  single link across operating systems, but the first visit needs internet and
  roughly 2.3 GB of hosting; it is not offline from the very first run.

There is no single executable that runs unchanged on Windows, macOS and Linux
with WebGPU support. The closest thing to “one version for every system” is a
web build opened in a Chromium browser (hosted as a PWA or served by a local
launcher/Electron shell), with a separate packaged build per operating system.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite development server and serve `models/` |
| `npm run build` | Type-check and build the app into `dist/` |
| `npm run preview` | Serve the production build and `models/` locally |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm test` | Run the Vitest test suite |
| `npm run model:download` | Download or resume the local model into `models/` |

---

## What the interface checks

On load the app performs two independent checks:

1. **Local model** — fetches `mlc-chat-config.json` and `ndarray-cache.json`,
   reads the expected shard list and checks the tokenizer files, the WebGPU
   WASM runtime and all weight shards with `HEAD` requests.
2. **WebGPU** — verifies that `navigator.gpu` exists and that the browser can
   provide a graphics adapter.

Possible states:

| State | Meaning |
|---|---|
| Checking | A check is still running |
| Ready / Available | The prerequisite passed |
| Not installed | The model metadata is absent from `models/` |
| Incomplete | Some model files are missing or have an unexpected size |
| Check failed | The server returned an unexpected response or malformed metadata |
| WebGPU unavailable | The browser or device cannot provide WebGPU |

The workspace is shown only when **both** the model and WebGPU are ready.
Without the model, the page always explains that the local model is missing
and where it must be placed.

---

## Project structure

```text
.
├── index.html                  # Vite HTML entry
├── public/
│   └── favicon.svg
├── models/
│   └── README.md               # Tracked; downloaded model files are ignored
├── scripts/
│   └── download-model.mjs      # Resumable Hugging Face downloader
├── src/
│   ├── App.tsx                 # Page composition and overall setup state
│   ├── main.tsx                # React entry
│   ├── styles.css              # All application styles
│   ├── components/
│   │   ├── AnnotatedText.tsx   # Source text with coloured tense highlights
│   │   ├── BlockingNotices.tsx # Missing model / incomplete model / WebGPU UI
│   │   ├── SetupPanel.tsx      # Prerequisite status cards
│   │   ├── TenseTimeline.tsx   # Past / Present / Future result columns
│   │   └── TenseWorkspace.tsx  # Editor, analysis progress and results
│   ├── engine/
│   │   ├── modelEngine.ts      # Lazy WebLLM engine using local model assets
│   │   └── modelEngine.test.ts
│   ├── hooks/
│   │   └── useSetupStatus.ts   # Runs the checks and exposes retry
│   ├── model/
│   │   ├── modelConfig.ts      # Model ID, paths and expected files
│   │   ├── modelFiles.ts       # Parses ndarray-cache.json
│   │   ├── checkModel.ts       # Local model readiness check
│   │   ├── checkWebGpu.ts      # WebGPU readiness check
│   │   └── *.test.ts
│   ├── tense/
│   │   ├── taxonomy.ts         # Tense labels, families and JSON Schema
│   │   ├── prompt.ts           # System prompt, limits and message builder
│   │   ├── analyze.ts          # Structured-output request, parser and retry
│   │   ├── analyze.test.ts
│   │   └── types.ts            # Fragment result types
│   └── utils/
│       └── formatBytes.ts
├── vite.config.ts              # React plugin, /models middleware, Vitest config
├── eslint.config.js
├── tsconfig.json
└── package.json
```

---

## Troubleshooting

### The page says “Local model not found”

- Run `npm run model:download` from the project root and wait for it to finish.
- Confirm that `models/Qwen3-4B-q4f16_1-MLC/mlc-chat-config.json` exists.
- Make sure the files are not inside a nested folder with a repeated model
  name.
- Choose **Check again**. Restarting `npm run dev` is not required after the
  files appear.

### The page says the model is incomplete

- Run `npm run model:download` again. The script fetches only missing files or
  files with the wrong size.
- The page lists the missing or invalid files; compare them with the expected
  folder contents above.
- Avoid editing `ndarray-cache.json` or renaming shard files.

### “WebGPU is not available”

- Use a recent desktop version of Chrome or Edge.
- Enable hardware acceleration in the browser settings and restart the browser.
- Check `chrome://gpu` (Chrome) or `edge://gpu` (Edge) to confirm WebGPU is
  enabled and not blocklisted.
- Update the graphics drivers if the browser supports WebGPU but reports no
  adapter.

### The model is installed, but the workspace is still hidden

Both checks must pass. If one card says **Checking** for a long time, confirm
that the dev/preview server is still running and that requests to `/models/…`
are not blocked by a proxy or another local server. Then choose **Check
again**.

### Port already in use

```bash
npm run dev -- --port 5174
npm run preview -- --port 4174
```

### I see only fake or tiny model files

Remove whatever is in `models/Qwen3-4B-q4f16_1-MLC/` and run
`npm run model:download` again. A real installation is about 2.3 GB; tiny test
files may pass the presence check but cannot run the model.
(`models/Qwen3-4B-q4f16_1-MLC/` is ignored by git, so deleting it is safe.)

### The analysis fails or reports a fragment mismatch

- Confirm the model folder contains the WASM runtime
  (`Qwen3-4B-q4f16_1_cs1k-webgpu.wasm`); `npm run model:download` will fetch it
  if it is missing.
- Very long or unusual input can push the model past its 4K context. Keep the
  text under the 4,000-character limit and try shorter sentences.
- If loading fails with a cache/network error, check the browser console for
  the failing `/models/...` URL and make sure the `/resolve/main/` alias is
  served (the Vite dev and preview servers handle this automatically).
- If loading runs out of GPU memory, close other GPU-heavy tabs or restart the
  browser, then try again.

---

## Privacy

There is no backend, analytics or telemetry. The model weights, the WASM
runtime and the entered text are processed locally in the browser and are not
sent to any server. After the files are installed, the app needs no internet
connection; the local server described above only serves files from the same
machine and never contacts the network.

---

## Limitations

- **English only**, and the 12 labels cover simple, continuous, perfect and
  perfect continuous forms in past, present and future.
- Input is capped at **4,000 characters** to stay within the model's 4K context
  and analysis output at 1,600 tokens.
- The first analysis downloads nothing (the files are served locally) but does
  copy weights into the browser cache and GPU memory, which can take a while.
- Only Chromium-based desktop browsers with WebGPU are supported.
- Fragment matching is strict: the model must copy source fragments verbatim
  and in order, otherwise the one corrective retry runs before an error is
  shown.

---

## Future improvements

- **Smaller model option for weaker GPUs.** If the 4B model is too heavy for the
  target machine (about 3.4 GB of VRAM and a large first load), test WebLLM's
  prebuilt `Qwen3-1.7B-q4f16_1-MLC` (about 2.0 GB of VRAM) — or another smaller
  model from the same family — before shipping a lite profile. This is not
  implemented yet: the model ID, runtime WASM, readiness check and downloader
  are currently pinned to `Qwen3-4B-q4f16_1-MLC`, and the smaller model's
  structured-output quality on the tense prompt would need to be evaluated
  first (it may require a shorter prompt or more retries).
- **Desktop packaging and offline distribution.** Electron wrapper or a small
  native launcher so a non-technical user can launch the app without starting
  a local server manually (see
  [Running fully offline and without a manually started server](#running-fully-offline-and-without-a-manually-started-server)).
