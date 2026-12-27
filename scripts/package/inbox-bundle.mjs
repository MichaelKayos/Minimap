// Eigenständiges stdio-Programm. Der Build bündelt alle JavaScript-Abhängigkeiten.
import { resolve } from 'node:path'
import { bundleProgram } from '../lib/node-sea.mjs'

await bundleProgram('scripts/package/inbox-entry.mjs', resolve(process.argv[2] ?? 'artifacts/inbox/minimap-inbox.cjs'))
