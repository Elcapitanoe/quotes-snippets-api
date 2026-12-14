import { defineConfig, type Plugin } from 'vite';

function localApiPlugin(): Plugin {
  return {
    name: 'local-quotes-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url ?? '/';
        const url = new URL(rawUrl, `http://${req.headers.host ?? 'localhost'}`);

        if (url.pathname !== '/api' && url.pathname !== '/api/') {
          next();
          return;
        }

        try {
          const module = await server.ssrLoadModule('/api/quotes.ts');
          const handler = module.default as {
            fetch: (request: Request) => Promise<Response>;
          };

          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') {
              headers.set(key, value);
            } else if (Array.isArray(value)) {
              headers.set(key, value.join(', '));
            }
          }

          const apiResponse = await handler.fetch(
            new Request(url, {
              method: req.method ?? 'GET',
              headers,
            }),
          );

          res.statusCode = apiResponse.status;
          apiResponse.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          res.end(Buffer.from(await apiResponse.arrayBuffer()));
        } catch (error) {
          server.ssrFixStacktrace(error as Error);
          next(error);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [localApiPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'esnext',
    assetsDir: 'assets',
    minify: true,
  },
  server: {
    port: 3000,
    host: true,
  },
  base: '/',
  publicDir: 'public',
});