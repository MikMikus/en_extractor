# English Tense Extractor

A local-first web app that reads an English text, splits it into fragments,
names the grammatical tense of each fragment and places it on a timeline from
**past** through **present** to **future**.

The engine is [WebLLM](https://github.com/mlc-ai/web-llm) running local
**Qwen3** models (`Qwen3-4B-q4f16_1-MLC` by default, with the smaller
`Qwen3-1.7B-q4f16_1-MLC` selectable in the app) directly in the browser with
WebGPU. There is no backend and no account: the model weights, the WASM runtime
and the text all stay on the user's device. The selected model loads lazily on
the first click of **Analyze text**; results are forced through
grammar-constrained JSON structured output, validated against the source text,
and retried once when a fragment cannot be mapped back to the input.

---

## Requirements

- **Node.js** `20.19+` or `22.12+` (Node 22 LTS or newer recommended) with npm.
- A current desktop **Chrome** or **Edge** with WebGPU and hardware
  acceleration enabled.
- A graphics adapter with roughly **3.4 GB of available VRAM** for the default
  Qwen3 4B model, or about **2.0 GB** for the optional Qwen3 1.7B model.
- About **2.5 GB of free disk space** for the 4B model, or **1.1 GB** for the
  1.7B model.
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

- If the selected model is present and WebGPU works, the **Workspace** section
  appears. Paste an English text (or choose **Use an example**) and select
  **Analyze text**. The first run with a model loads it into GPU memory with a
  progress bar; later runs reuse the same engine.
- The **Local model** selector offers Qwen3 4B and Qwen3 1.7B. Switching models
  immediately re-checks whether that model is installed and unloads the
  previous one from GPU memory.
- If the selected model is absent, the page shows which folder and download
  command are needed.
- If the browser has no usable WebGPU adapter, a separate notice explains what
  to check.

The models are not shipped with this repository. By default, files are
downloaded into `models/Qwen3-4B-q4f16_1-MLC/`; the smaller model optionally
lives in `models/Qwen3-1.7B-q4f16_1-MLC/`.

---

## The local model

### Which model?

| | Qwen3 4B (default) | Qwen3 1.7B (optional, lighter) |
|---|---|---|
| Model ID | `Qwen3-4B-q4f16_1-MLC` | `Qwen3-1.7B-q4f16_1-MLC` |
| Source | [`mlc-ai/Qwen3-4B-q4f16_1-MLC`](https://huggingface.co/mlc-ai/Qwen3-4B-q4f16_1-MLC) | [`mlc-ai/Qwen3-1.7B-q4f16_1-MLC`](https://huggingface.co/mlc-ai/Qwen3-1.7B-q4f16_1-MLC) |
| Format | MLC / WebLLM prebuilt model | MLC / WebLLM prebuilt model |
| Weights | 4-bit quantized, about 2.3 GB | 4-bit quantized, about 1.0 GB |
| WASM runtime | 6.6 MB | 6.3 MB |
| Approx. GPU memory | about 3.4 GB VRAM | about 2.0 GB VRAM |

Both models appear in the **Local model** selector in the setup panel. The
choice is remembered in browser `localStorage`. Switching models immediately
runs the readiness check for the newly selected folder, unloads the previous
engine from GPU memory and loads the selected model on the next analysis.

Qwen3 4B is the default because it follows the tense prompt more reliably. The
1.7B model is intended for machines that cannot spare roughly 3.4 GB of GPU
memory; check its output more carefully on long or unusual texts. In browser
checks with this app's prompt, Qwen3 1.7B handled the four-tense example and
returned all 11 fragments of a longer past-tense paragraph, but labelled two
Past Perfect clauses in that paragraph as Past Simple and failed fragment
matching on a text mixing six advanced tenses. Qwen3 4B handled the same
advanced text (with one tense-label mistake).

**About the `q4f16_1` name:** the `q4` part means the model weights are
quantized to 4 bits. The `f16` part refers to the precision of activations and
computation, **not** to 16-bit weights. It is therefore smaller than a q8
variant and far smaller than full-precision files such as `q0f16`.

### Expected folders

```text
models/
├── Qwen3-4B-q4f16_1-MLC/
│   ├── mlc-chat-config.json
│   ├── ndarray-cache.json
│   ├── params_shard_0.bin
│   ├── params_shard_1.bin
│   ├── … (all weight shards listed in ndarray-cache.json)
│   ├── tensor-cache.json
│   ├── tokenizer.json
│   ├── tokenizer_config.json
│   ├── vocab.json
│   ├── merges.txt
│   └── Qwen3-4B-q4f16_1_cs1k-webgpu.wasm
└── Qwen3-1.7B-q4f16_1-MLC/          # optional
    ├── mlc-chat-config.json
    ├── ndarray-cache.json
    ├── params_shard_*.bin
    ├── tensor-cache.json
    ├── tokenizer.json
    ├── tokenizer_config.json
    ├── vocab.json
    ├── merges.txt
    └── Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm
```

Each `*.wasm` file is the WebGPU runtime matched to `@mlc-ai/web-llm` 0.2.89's
prebuilt record for that model. It is served from the same local folder as the
weights, so inference needs no network access. `src/model/modelConfig.test.ts`
checks that the model ids, runtime file names and source URLs still match the
installed WebLLM package.

The files must sit **directly** inside `models/<model id>/`. Do not add an
extra folder level (for example
`models/Qwen3-4B-q4f16_1-MLC/Qwen3-4B-q4f16_1-MLC/`).

The `models/` directory is listed in `.gitignore`; only `models/README.md` is
tracked. Never commit the weights.

### Option A — automatic download (recommended)

```bash
# Default Qwen3 4B model
npm run model:download

# Optional smaller Qwen3 1.7B model (about 1.0 GB)
npm run model:download:1.7b

# Both models
npm run model:download:all
```

The script downloads the official files from Hugging Face plus the matching
WASM runtime into `models/<model id>/`. It is safe to run again after an
interruption: files that already have the correct size are skipped and only
missing or incomplete files are fetched.

Useful variants (the model flag works with any of the commands above):

```bash
# Show which files would be downloaded without downloading them
npm run model:download:1.7b -- --dry-run

# Re-download every file, even ones that look complete
npm run model:download:1.7b -- --force
```

### Option B — manual download

Choose either method below and run it from the project root. The examples use
Qwen3 4B; replace the model id with `Qwen3-1.7B-q4f16_1-MLC` in both places for
the smaller model. The WASM runtime is not part of the Hugging Face repository
— the automatic script fetches it, or copy it manually from the URL recorded in
`src/model/modelConfig.ts`.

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
the metadata, tokenizer files, the model's WASM runtime and every weight shard
listed in `ndarray-cache.json`; a missing or wrongly sized file is reported by
name.

### How models are served

- `npm run dev` and `npm run preview` expose the project-level `models/` folder
  at `/models/…`. The readiness check reads the flat paths
  `/models/<model id>/<file>`.
- WebLLM itself expects a Hugging Face style `/resolve/main/` suffix, so the
  engine URL is `/models/<model id>/resolve/main/`. The Vite middleware maps
  that prefix back to the flat local folder for every model (and serves the
  WASM runtime from `/models/<model id>/<runtime>.wasm`).
- During `npm run build` the models are **not** copied into `dist/`; they stay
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

Upload the contents of `dist/` to the web root, and make each installed model
available at the same origin under:

```text
/models/<model id>/<file>
/models/<model id>/resolve/main/<file>   # same files via alias
/models/<model id>/<runtime>.wasm
```

For example, for the default model `<model id>` is `Qwen3-4B-q4f16_1-MLC` and
`<runtime>` is `Qwen3-4B-q4f16_1_cs1k-webgpu.wasm`. Copy the downloaded model
folder(s) to `dist/models/` on the server or configure the web server to alias
`/models/` to the external model folder. The static server must support `HEAD`
and byte-range requests for large files; the readiness check uses `HEAD`
requests with `Content-Length` to verify the shards, and WebLLM caches files
using range requests.

The `/resolve/main/` alias is required because WebLLM rewrites model URLs to
that shape. On nginx-style servers, rewrite
`/models/<model id>/resolve/main/(.*)` to `/models/<model id>/$1`. Any other
static host can be configured similarly, or the files can be duplicated under
both paths.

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

1. On a connected machine install dependencies and download the model(s)
   (`npm install`, then `npm run model:download` for 4B and optionally
   `npm run model:download:1.7b`).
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
| `npm run model:download` | Download or resume the default Qwen3 4B model into `models/` |
| `npm run model:download:1.7b` | Download or resume the smaller Qwen3 1.7B model into `models/` |
| `npm run model:download:all` | Download or resume both models |

The downloader also accepts `--model <model id>`; see the model section above
for `--dry-run` and `--force`.

---

## What the interface checks

On load the app performs two independent checks for the selected model:

1. **Local model** — fetches `mlc-chat-config.json` and `ndarray-cache.json`,
   reads the expected shard list and checks the tokenizer files, the selected
   model's WebGPU WASM runtime and all weight shards with `HEAD` requests. The
   check runs again immediately whenever the **Local model** selector changes.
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
│   │   ├── modelConfig.ts      # Model catalog: ids, paths, runtime and files
│   │   ├── modelFiles.ts       # Parses ndarray-cache.json
│   │   ├── modelSelection.ts   # Persists the selected model in localStorage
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

### The page says the selected model is not downloaded

- Note which model the **Local model** selector shows.
- For Qwen3 4B run `npm run model:download`; for Qwen3 1.7B run
  `npm run model:download:1.7b`. Wait for it to finish.
- Confirm that `models/<model id>/mlc-chat-config.json` exists.
- Make sure the files are not inside a nested folder with a repeated model
  name.
- Choose **Check again**. Restarting `npm run dev` is not required after the
  files appear.

### The page says the model is incomplete

- Run the download command shown on the card (or `npm run model:download:all`)
  again. The script fetches only missing files or files with the wrong size.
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

Remove whatever is in `models/<model id>/` and run the matching download
command again. A real 4B installation is about 2.3 GB and the 1.7B installation
is about 1.0 GB; tiny test files may pass the presence check but cannot run
the model. (Model folders under `models/` are ignored by git, so deleting them
is safe.)

### The analysis fails or reports a fragment mismatch

- Confirm the selected model folder contains its WASM runtime
  (`Qwen3-4B-q4f16_1_cs1k-webgpu.wasm` for 4B,
  `Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm` for 1.7B); the download commands fetch
  it if it is missing.
- Very long or unusual input can push the model past its 4K context. Keep the
  text under the 4,000-character limit and try shorter sentences.
- The 1.7B model is less capable than 4B. If it repeatedly returns invalid
  fragments, switch back to Qwen3 4B in the selector.
- If loading fails with a cache/network error, check the browser console for
  the failing `/models/...` URL and make sure the `/resolve/main/` alias is
  served (the Vite dev and preview servers handle this automatically).
- If loading runs out of GPU memory, close other GPU-heavy tabs, restart the
  browser or switch to the smaller 1.7B model.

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

- **Desktop packaging and offline distribution.** Electron wrapper or a small
  native launcher so a non-technical user can launch the app without starting
  a local server manually (see
  [Running fully offline and without a manually started server](#running-fully-offline-and-without-a-manually-started-server)).
