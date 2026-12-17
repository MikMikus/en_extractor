# Local model folder

Model files are **not** committed to this repository.

Place the files of `mlc-ai/Qwen3-4B-q4f16_1-MLC` and the matching WebGPU WASM
runtime in:

```text
models/Qwen3-4B-q4f16_1-MLC/
```

Optionally place the smaller `mlc-ai/Qwen3-1.7B-q4f16_1-MLC` model and its
runtime in:

```text
models/Qwen3-1.7B-q4f16_1-MLC/
```

From the project root, run:

```bash
npm run model:download          # Qwen3 4B (default, about 2.3 GB)
npm run model:download:1.7b     # Qwen3 1.7B (lighter, about 1.0 GB)
npm run model:download:all      # both
```

Both models can be selected in the app's **Local model** selector. See the
main [`README.md`](../README.md) for manual download instructions, VRAM
requirements and details about the expected files.
