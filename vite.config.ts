// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where the dev server forwards API calls. Defaults to the Rails dev server's
// usual port; override when Rails is on another one:
//   API_PROXY_TARGET=http://localhost:3011 npm start
const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:3001';

// changeOrigin rewrites the Host header to the target's. That matters twice
// over: Rails' development host authorization would otherwise reject a
// forwarded `*.ts.net` Host, and rack-cors only allows the localhost origin.
const proxyToApi = { target: apiTarget, changeOrigin: true };

// Print the proxy target alongside Vite's own URLs. Port 3001 is regularly
// taken by other projects on this machine, so Rails often ends up somewhere
// else — and a proxy quietly forwarding to a stale port (or to whatever else
// has claimed it) is far more confusing than one you can see is wrong.
const logApiProxyTarget = {
  name: 'log-api-proxy-target',
  configureServer(server: import('vite').ViteDevServer) {
    const printUrls = server.printUrls.bind(server);
    server.printUrls = () => {
      printUrls();
      server.config.logger.info(
        `  \x1b[32m➜\x1b[0m  \x1b[1mAPI proxy\x1b[22m: ${apiTarget} \x1b[2m(API_PROXY_TARGET)\x1b[22m`
      );
    };
  }
};

export default defineConfig({
  plugins: [react(), logApiProxyTarget],
  base: './',
  server: {
    port: 5173, // Changed from 3000 to avoid conflict with Rails
    // Reachable from other machines only when started with --host; without
    // it Vite binds to localhost. Vite 6 also refuses requests whose Host
    // header isn't allow-listed (DNS-rebinding defence), so the Tailscale
    // domain has to be named here — a leading dot covers all subdomains.
    allowedHosts: ['.ts.net', 'localhost'],
    // Mirrors what nginx does in production and on the T480: the browser
    // talks to this origin only, so there is no CORS in play and no absolute
    // API URL baked into the bundle. It also means Rails can stay bound to
    // loopback while reviewing over Tailscale — only Vite is exposed.
    // Used when VITE_API_URL is relative (`/api/v1`); the default .env points
    // straight at Rails, which keeps the plain local workflow unchanged.
    proxy: {
      '/api': proxyToApi,
      // The API serves the email-link landing pages on these exact paths
      // (PagesController) — same two nginx forwards, for the same reason.
      '/verify_email': proxyToApi,
      '/reset_password': proxyToApi
    }
  },
  build: {
    outDir: 'dist/renderer'
  }
});
