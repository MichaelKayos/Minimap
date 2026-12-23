// Die CLI `minimap` als ein Bündel (agenten-zugriff/16), wie das Programm `inbox`.
import { resolve } from 'node:path'
import { bundleProgram } from '../lib/node-sea.mjs'

await bundleProgram('scripts/package/minimap-cli-entry.mjs', resolve(process.argv[2] ?? 'artifacts/cli/minimap.cjs'))
