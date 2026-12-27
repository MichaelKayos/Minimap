// Nur für den Paketbau: das Einzelprogramm `minimap-inbox` aus dem Bündel (scripts/lib/node-sea.mjs).
import { join, resolve } from 'node:path'
import { buildSea } from '../lib/node-sea.mjs'

const staging = resolve('artifacts', 'inbox')
await buildSea({ staging, main: join(staging, 'minimap-inbox.cjs'), program: 'minimap-inbox' })
