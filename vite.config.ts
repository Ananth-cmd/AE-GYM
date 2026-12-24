import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The built app may only run its own code and may only talk to Google's AI address.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self' https://generativelanguage.googleapis.com; base-uri 'none'; form-action 'none'"
const lock = { name: 'csp', apply: 'build' as const, transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' as const }] }

export default defineConfig({ plugins: [react(), lock], base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 }, server: { port: 5183, strictPort: true } })
