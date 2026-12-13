import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET = 'http://127.0.0.1:3001' } = loadEnv(mode, '.', 'API_PROXY_TARGET')
  const proxy = { '/api': API_PROXY_TARGET }
  return {
    server: {
      proxy,
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/backend/.*/**', '**/test-results/**'],
      },
    },
    preview: { proxy },
  }
})
