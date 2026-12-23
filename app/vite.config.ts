import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Online services the application talks to: IGN mapping and the optional AI providers. */
const CONNECTED_SERVICES = [
  'https://data.geopf.fr',
  'https://api.groq.com',
  'https://generativelanguage.googleapis.com',
  'https://api.mistral.ai',
  'https://api.cerebras.ai',
  'https://openrouter.ai',
]

/**
 * Content Security Policy: the page may only run its own scripts and reach the services above.
 * Inline styles stay allowed for the map library and the print preview.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://data.geopf.fr",
  `connect-src 'self' ${CONNECTED_SERVICES.join(' ')}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

/**
 * Adds the Content Security Policy to the production page only
 * (the development server needs inline scripts for hot reload).
 * @returns Vite plugin.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
      { tag: 'meta', attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' }, injectTo: 'head' },
    ],
  }
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  // Relative paths: the build works as is on any static host, including a sub-folder (GitHub Pages).
  base: './',
})
