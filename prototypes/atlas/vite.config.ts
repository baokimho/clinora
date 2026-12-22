import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect, type Plugin } from 'vite'
import { assetUrl, layers } from './src/layers'

const root = fileURLToPath(new URL('.', import.meta.url))
const headers = {
  'Content-Security-Policy': "script-src 'self'; connect-src 'self' ws://127.0.0.1:4183; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'",
}

function atlasAssets(): Plugin {
  const files = new Map<string, string>(layers.map(({ id, directory }) => [
    assetUrl(id),
    fileURLToPath(new URL(`../../Clinora-Assets/exports/z-anatomy-1.0/${directory}/${id}.glb`, import.meta.url)),
  ]))
  const serve: Connect.NextHandleFunction = async (request, response, next) => {
    const file = request.url && files.get(request.url)
    if (!file) {
      if (request.url?.startsWith('/atlas-assets/')) {
        response.writeHead(404).end()
        return
      }
      next()
      return
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end()
      return
    }
    try {
      const asset = await stat(file)
      if (!asset.isFile()) {
        response.writeHead(404).end()
        return
      }
      response.writeHead(200, {
        'Content-Type': 'model/gltf-binary',
        'Content-Length': asset.size,
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      })
      if (request.method === 'HEAD') {
        response.end()
        return
      }
      const stream = createReadStream(file)
      response.once('close', () => stream.destroy())
      stream.on('error', () => response.destroy())
      stream.pipe(response)
    } catch {
      response.writeHead(404).end()
    }
  }
  return {
    name: 'local-atlas-approved-assets',
    configureServer: server => { server.middlewares.use(serve) },
    configurePreviewServer: server => { server.middlewares.use(serve) },
  }
}

export default defineConfig({
  root,
  publicDir: false,
  plugins: [atlasAssets()],
  server: {
    host: '127.0.0.1', port: 4183, strictPort: true, cors: false, headers,
    fs: {
      strict: true,
      allow: [root],
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/Clinora-Assets/**'],
    },
  },
  preview: { host: '127.0.0.1', port: 4183, strictPort: true, cors: false, headers },
})
