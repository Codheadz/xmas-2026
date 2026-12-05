import { defineConfig } from 'vite';

// Relative asset paths (base: './') because the built output is uploaded
// to projects/<projectId>/web/ and served from that project's own
// subdomain root, not from a path Vite could know at build time (there is
// no projectId yet when this Starter is unzipped — see sandbox.json).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist'
  },
  plugins: [mockSandboxSdkPlugin()]
});

/**
 * Dev-only: serves a localStorage-backed stand-in for
 * /_sandbox/v1/sdk.js so `npm run dev` works before any project exists.
 * In a real deployment the POC's own origin serves the real, centrally
 * versioned SDK (infra/lib/platform-stack.ts's /_sandbox/v1/* behaviour)
 * — this plugin never touches the production build, only `vite dev`'s
 * middleware chain, and dev/mock-sdk.js is never copied into dist/.
 */
function mockSandboxSdkPlugin() {
  return {
    name: 'sandbox-mock-sdk-dev-only',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/_sandbox/v1/sdk.js') {
          req.url = '/dev/mock-sdk.js';
        }
        next();
      });
    }
  };
}
