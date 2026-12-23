// Nur für den Paketbau: das Einzelprogramm `minimap` aus dem Bündel (scripts/lib/node-sea.mjs).
import { join, resolve } from 'node:path'
import { buildSea } from '../lib/node-sea.mjs'

const staging = resolve('artifacts', 'cli')
await buildSea({ staging, main: join(staging, 'minimap.cjs'), program: 'minimap' })
