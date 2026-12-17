#!/usr/bin/env node
/**
 * Downloads prebuilt WebLLM models into models/<model id>/, together with the
 * matching WebGPU WASM runtime used to execute them.
 *
 * Default: Qwen3 4B. Use `--model Qwen3-1.7B-q4f16_1-MLC` or `--all` for the
 * smaller model; `npm run model:download:1.7b` is a shortcut for the former.
 *
 * The models are intentionally kept outside version control and outside the
 * built `dist/` bundle. Re-running the script skips files that already exist
 * with the expected size, so interrupted downloads can simply be resumed.
 */
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SKIPPED_FILES = new Set(['.gitattributes', 'README.md']);
const USER_AGENT = 'en-extractor-model-downloader';
const DEFAULT_MODEL = 'Qwen3-4B-q4f16_1-MLC';

// Keep these in sync with src/model/modelConfig.ts. modelConfig.test.ts checks
// the same model ids, runtime file names, byte sizes and URLs against the
// installed WebLLM package.
const MODELS = {
  'Qwen3-4B-q4f16_1-MLC': {
    repository: 'mlc-ai/Qwen3-4B-q4f16_1-MLC',
    runtime: {
      path: 'Qwen3-4B-q4f16_1_cs1k-webgpu.wasm',
      size: 6_874_869,
      url: 'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen3-4B-q4f16_1_cs1k-webgpu.wasm',
    },
  },
  'Qwen3-1.7B-q4f16_1-MLC': {
    repository: 'mlc-ai/Qwen3-1.7B-q4f16_1-MLC',
    runtime: {
      path: 'Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm',
      size: 6_589_747,
      url: 'https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/main/web-llm-models/v0_2_87/base/Qwen3-1.7B-q4f16_1_cs1k-webgpu.wasm',
    },
  },
};

const rawArgs = process.argv.slice(2);
const DRY_RUN = rawArgs.includes('--dry-run');
const FORCE = rawArgs.includes('--force');
const ALL = rawArgs.includes('--all');

function readOption(name) {
  const index = rawArgs.indexOf(name);
  if (index === -1) {
    return null;
  }
  const value = rawArgs[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`Option ${name} needs a model id.`);
  }
  return value;
}

function selectModels() {
  if (ALL) {
    return Object.keys(MODELS);
  }
  const requested = readOption('--model') ?? DEFAULT_MODEL;
  if (!Object.hasOwn(MODELS, requested)) {
    throw new Error(
      `Unknown model "${requested}". Available: ${Object.keys(MODELS).join(', ')}`,
    );
  }
  return [requested];
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

function fileSize(entry) {
  if (typeof entry.lfs?.size === 'number') {
    return entry.lfs.size;
  }
  if (typeof entry.size === 'number') {
    return entry.size;
  }
  return null;
}

async function listModelFiles(repository) {
  const treeUrl = `https://huggingface.co/api/models/${repository}/tree/main?recursive=true&limit=1000`;
  const response = await fetch(treeUrl, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
  });

  if (!response.ok) {
    throw new Error(
      `Hugging Face returned HTTP ${response.status} while listing ${repository}.`,
    );
  }

  const entries = await response.json();
  if (!Array.isArray(entries)) {
    throw new Error('Hugging Face returned an unexpected file listing.');
  }

  return entries
    .filter(
      (entry) =>
        entry &&
        entry.type === 'file' &&
        typeof entry.path === 'string' &&
        !SKIPPED_FILES.has(entry.path),
    )
    .map((entry) => ({
      path: entry.path,
      size: fileSize(entry),
    }));
}

function resolveDestination(targetDirectory, relativePath) {
  const destination = resolve(targetDirectory, relativePath);
  if (
    destination !== targetDirectory &&
    !destination.startsWith(`${targetDirectory}${sep}`)
  ) {
    throw new Error(`Refusing to write outside the model folder: ${relativePath}`);
  }
  return destination;
}

function modelFileUrl(repository, relativePath) {
  const encodedPath = relativePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `https://huggingface.co/${repository}/resolve/main/${encodedPath}`;
}

async function alreadyDownloaded(path, expectedSize) {
  if (expectedSize === null) {
    return false;
  }
  try {
    const info = await stat(path);
    return info.isFile() && info.size === expectedSize;
  } catch {
    return false;
  }
}

async function downloadFile(file, index, total, context) {
  const { repository, targetDirectory } = context;
  const destination = resolveDestination(targetDirectory, file.path);
  const partial = `${destination}.part`;
  const label = `[${index + 1}/${total}]`;

  if (!FORCE && (await alreadyDownloaded(destination, file.size))) {
    console.log(`${label} skip     ${file.path} (already complete)`);
    return 'skipped';
  }

  const sizeLabel = file.size === null ? '' : `, ${formatBytes(file.size)}`;
  console.log(`${label} download ${file.path}${sizeLabel}`);

  await mkdir(dirname(destination), { recursive: true });

  try {
    const response = await fetch(
      file.url ?? modelFileUrl(repository, file.path),
      {
        headers: { 'User-Agent': USER_AGENT },
      },
    );

    if (!response.ok || !response.body) {
      throw new Error(
        `Hugging Face returned HTTP ${response.status} for ${file.path}.`,
      );
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.startsWith('text/html')) {
      throw new Error(
        `Received an HTML page instead of model data for ${file.path}.`,
      );
    }

    await pipeline(
      Readable.fromWeb(response.body),
      createWriteStream(partial),
    );

    const written = await stat(partial);
    if (file.size !== null && written.size !== file.size) {
      throw new Error(
        `Size mismatch for ${file.path}: expected ${file.size} bytes, received ${written.size}.`,
      );
    }

    await rename(partial, destination);
    return 'downloaded';
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}

async function downloadModel(modelId) {
  const model = MODELS[modelId];
  const targetDirectory = resolve(PROJECT_ROOT, 'models', modelId);
  const repository = model.repository;

  console.log(`Model:  ${repository}`);
  console.log(`Folder: models/${modelId}`);
  console.log('');

  const files = await listModelFiles(repository);
  if (files.length === 0) {
    throw new Error('The model repository returned no downloadable files.');
  }
  files.push({ ...model.runtime, url: model.runtime.url });

  const totalBytes = files.reduce((sum, file) => sum + (file.size ?? 0), 0);

  if (DRY_RUN) {
    for (const file of files) {
      console.log(`${file.path} (${formatBytes(file.size ?? 0)})`);
    }
    console.log('');
    console.log(
      `Would download ${files.length} files, ${formatBytes(totalBytes)} in total.`,
    );
    return;
  }

  await mkdir(targetDirectory, { recursive: true });
  console.log(
    `Downloading ${files.length} files (${formatBytes(totalBytes)}). Existing complete files are skipped.`,
  );
  console.log('');

  let downloaded = 0;
  let skipped = 0;

  for (const [index, file] of files.entries()) {
    const outcome = await downloadFile(file, index, files.length, {
      repository,
      targetDirectory,
    });
    if (outcome === 'downloaded') {
      downloaded += 1;
    } else {
      skipped += 1;
    }
  }

  console.log('');
  console.log(
    `Done: ${downloaded} downloaded, ${skipped} already complete. The model is ready in models/${modelId}/.`,
  );
}

async function main() {
  const modelIds = selectModels();

  for (const [index, modelId] of modelIds.entries()) {
    if (index > 0) {
      console.log('');
      console.log('----------------------------------------');
      console.log('');
    }
    await downloadModel(modelId);
  }
}

main().catch((error) => {
  console.error('');
  console.error(
    `Download failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  console.error(
    'Check your internet connection and run the same command again. Completed files will be reused.',
  );
  process.exitCode = 1;
});
