# English Tense Extractor

A local-first web app that will read an English text, split it into fragments,
name the grammatical tense of each fragment and place it on a timeline from
**past** through **present** to **future**.

The intended engine is [WebLLM](https://github.com/mlc-ai/web-llm) running the
**Qwen3 4B** model (`Qwen3-4B-q4f16_1-MLC`) directly in the browser with
WebGPU. There is no backend and no account: text is meant to stay on the
user's device.

> **Current milestone: project foundation.**  
> This version contains the application shell, local model installation,
> readiness checks and the documented build/run workflow. The extraction
> engine is **not connected yet**: when the model and WebGPU are available, the
> workspace opens, but choosing **Analyze text** shows an explicit notice and
> does not produce tense results. The example on the landing page is labelled
> as an illustration for the same reason.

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
| Download size | about 2.3 GB (2.1 GiB) |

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
    └── merges.txt
```

The files must sit **directly** inside `models/Qwen3-4B-q4f16_1-MLC/`. Do not
add an extra folder level (for example
`models/Qwen3-4B-q4f16_1-MLC/Qwen3-4B-q4f16_1-MLC/`).

The `models/` directory is listed in `.gitignore`; only `models/README.md` is
tracked. Never commit the weights.

### Option A — automatic download (recommended)

```bash
npm run model:download
```

The script downloads the official files from Hugging Face into
`models/Qwen3-4B-q4f16_1-MLC/`. It is safe to run again after an interruption:
files that already have the correct size are skipped and only missing or
incomplete files are fetched.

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
  at `/models/…`. The app reads the model from
  `/models/Qwen3-4B-q4f16_1-MLC/`.
- During `npm run build` the model is **not** copied into `dist/`; it stays
  outside the bundle and repository history.
- Unknown paths below `/models/` return HTTP 404, so a missing file is never
  mistaken for the app's HTML page.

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
/models/Qwen3-4B-q4f16_1-MLC/
```

For example, copy the downloaded model folder to `dist/models/` on the server
or configure the web server to alias `/models/` to the external model folder.
The static server must support `HEAD` and byte-range requests for large files;
the readiness check uses `HEAD` requests with `Content-Length` to verify the
shards.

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
   reads the expected shard list and checks the tokenizer files and all weight
   shards with `HEAD` requests.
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
│   │   ├── BlockingNotices.tsx # Missing model / incomplete model / WebGPU UI
│   │   ├── SetupPanel.tsx      # Prerequisite status cards
│   │   └── TenseWorkspace.tsx  # Editor, timeline preview and milestone notice
│   ├── hooks/
│   │   └── useSetupStatus.ts   # Runs the checks and exposes retry
│   ├── model/
│   │   ├── modelConfig.ts      # Model ID, paths and expected files
│   │   ├── modelFiles.ts       # Parses ndarray-cache.json
│   │   ├── checkModel.ts       # Local model readiness check
│   │   ├── checkWebGpu.ts      # WebGPU readiness check
│   │   └── *.test.ts
│   ├── tense/
│   │   └── types.ts            # Contract for future extraction results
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

---

## Privacy

There is no backend, analytics or telemetry. In the current milestone, text
entered in the workspace is kept only in the page's memory and is not sent
anywhere. In the finished app the model and the text will be processed locally
in the browser.

---

## Roadmap

This milestone intentionally stops at the foundation. Next steps:

1. Pin the WebLLM engine configuration for the local model and load it on
   demand with progress feedback.
2. Design and test the prompt that asks Qwen for structured tense fragments.
3. Parse and validate the model output, with retries or clear failure states
   for malformed answers.
4. Pin the returned fragments onto the interactive past / present / future
   timeline and highlight them in the source text.
5. Add end-to-end tests with a real model and document GPU/browser limits.
