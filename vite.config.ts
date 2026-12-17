import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import sirv from 'sirv';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const modelsDirectory = fileURLToPath(new URL('./models', import.meta.url));

// WebLLM appends `/resolve/main/` to model URLs that do not already look like
// Hugging Face resolve URLs. The engine therefore requests
// `/models/<id>/resolve/main/<file>`; map that back to the flat local folder
// for every served model.
const WEBLLM_RESOLVE_PATTERN = /^\/([^/]+)\/resolve\/main\/(.+)$/;

/**
 * Serves `/models/*` from the project-level `models/` folder in both dev and
 * preview. The model is never imported or copied into `dist`, and unknown
 * paths below `/models` return a real 404 instead of the SPA fallback page so
 * the readiness check can tell "file absent" from "server misconfigured".
 */
function localModelsPlugin(): Plugin {
  const serve = sirv(modelsDirectory, {
    dev: true,
    etag: true,
    maxAge: 0,
    extensions: [],
    dotfiles: false,
  });

  // Connect always passes a `next` callback, and sirv falls through to it on
  // a miss. Answer with 404 ourselves so Vite's SPA fallback never turns a
  // missing weight file into an HTML 200 response.
  const middleware = (
    request: Parameters<typeof serve>[0],
    response: Parameters<typeof serve>[1],
  ) => {
    const requestUrl = request.url ?? '/';
    const resolveMatch = WEBLLM_RESOLVE_PATTERN.exec(requestUrl);

    if (resolveMatch) {
      const [, modelId, filePath] = resolveMatch;
      if (modelId !== undefined && filePath !== undefined) {
        request.url = `/${modelId}/${filePath}`;
      }
    }

    serve(request, response, () => {
      response.statusCode = 404;
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.end('Model file not found');
    });
  };

  return {
    name: 'serve-local-models',
    configureServer(server) {
      server.middlewares.use('/models', middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/models', middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), localModelsPlugin()],
  server: {
    port: 5173,
  },
  preview: {
    port: 4173,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
