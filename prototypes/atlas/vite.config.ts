import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect, type Plugin } from 'vite'
import { assetUrl, cardiovascularLayers, cardiovascularResources, layers } from './src/layers.ts'

const root = fileURLToPath(new URL('.', import.meta.url))
const cardiovascularRoot = fileURLToPath(new URL(
  '../../Clinora-Assets/exports/z-anatomy-1.0-cardiovascular-candidate-final/', import.meta.url,
))
const cardiovascularGroupsUrl = '/atlas-assets/cardiovascular-groups.json'
const expectedGroupCounts = { arteries: 283, veins: 131 }
const headers = {
  'Content-Security-Policy': "script-src 'self'; connect-src 'self' ws://127.0.0.1:4183; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'",
}

function atlasAssets(): Plugin {
  const files = new Map<string, string>(layers.map(({ id, directory }) => [
    assetUrl(id),
    fileURLToPath(new URL(`../../Clinora-Assets/exports/z-anatomy-1.0/${directory}/${id}.glb`, import.meta.url)),
  ]))
  for (const resource of ['heart', 'vascular-network'] as const) {
    files.set(assetUrl(resource), join(cardiovascularRoot, `${resource}.glb`))
  }
  const serve: Connect.NextHandleFunction = async (request, response, next) => {
    if (request.url === cardiovascularGroupsUrl) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end()
        return
      }
      try {
        const [manifestText, mappingText] = await Promise.all([
          readFile(join(cardiovascularRoot, 'asset-manifest.json'), 'utf8'),
          readFile(join(cardiovascularRoot, 'selection-mapping.json'), 'utf8'),
        ])
        const manifest = JSON.parse(manifestText)
        const mapping = JSON.parse(mappingText)
        const networkRevision = cardiovascularResources['vascular-network'].revision
        if (manifest.validation_status !== 'passed' ||
          manifest.source_sha256 !== cardiovascularResources['vascular-network'].sourceRevision ||
          manifest.assets.heart.sha256 !== cardiovascularResources.heart.revision ||
          manifest.assets['vascular-network'].sha256 !== networkRevision ||
          mapping.source_sha256 !== cardiovascularResources['vascular-network'].sourceRevision ||
          createHash('sha256').update(mappingText).digest('hex') !== cardiovascularResources['vascular-network'].mappingRevision) {
          throw new Error('Cardiovascular candidate provenance does not match the approved viewer revision')
        }
        const groupMembership = new Map(cardiovascularLayers.flatMap(({ id }) => {
          if (id === 'heart') return []
          const references: unknown = mapping.groups[id]
          if (!Array.isArray(references)) throw new Error(`Missing ${id} selection mapping`)
          const indices = references.map(reference => {
            const entry = mapping.source_objects[reference]
            const nodes = entry?.nodes?.filter((node: { asset?: string; asset_revision?: string }) =>
              node.asset === 'vascular-network.glb' && node.asset_revision === networkRevision)
            if (nodes?.length !== 1 || !Number.isInteger(nodes[0].node_index)) {
              throw new Error(`Invalid ${id} selection mapping`)
            }
            return nodes[0].node_index as number
          })
          if (indices.length !== expectedGroupCounts[id] || new Set(indices).size !== indices.length) {
            throw new Error(`Unexpected ${id} membership`)
          }
          return [[id, indices.sort((a, b) => a - b)] as const]
        }))
        const arteries = groupMembership.get('arteries')
        const veins = groupMembership.get('veins')
        if (!arteries || !veins) throw new Error('Cardiovascular group mapping is incomplete')
        if (arteries.some(index => veins.includes(index)) ||
          new Set([...arteries, ...veins]).size !== 414 ||
          [...arteries, ...veins].some(index => index < 0 || index >= 414)) {
          throw new Error('Cardiovascular group membership is incomplete or overlapping')
        }
        const body = JSON.stringify({ asset_sha256: networkRevision, groups: { arteries, veins } })
        response.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Cross-Origin-Resource-Policy': 'same-origin',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
        })
        response.end(request.method === 'HEAD' ? undefined : body)
      } catch (error) {
        const code = error instanceof Error && 'code' in error ? error.code : undefined
        const missing = code === 'ENOENT'
        if (!missing) console.error('Cardiovascular candidate group metadata failed integrity checks:', error)
        response.writeHead(missing ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(
          missing ? 'Cardiovascular candidate metadata is unavailable' : 'Cardiovascular candidate metadata failed integrity checks',
        )
      }
      return
    }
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
