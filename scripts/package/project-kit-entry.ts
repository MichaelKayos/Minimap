// Programmeinstieg des Projekt-Kits; `npm run kit:build` bündelt ihn zur Vorlage von `.minimap/kit.mjs`. TypeScript, damit
// `tsconfig.node.json` ihn prüft: Als `.mjs` zöge er über den XML-Leser die Typen des Browsers in `tsconfig.scripts.json`.
import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { projectFiles } from '../project-kit/files.ts'
import { runKit } from '../project-kit/run.ts'

// Das Projekt ist der Ordner über `.minimap/`, gleich von wo aus der Aufruf kommt.
const self = fileURLToPath(import.meta.url)
const files = projectFiles(dirname(dirname(self)))
const { out, err, exitCode } = runKit(process.argv.slice(2), files, readFileSync(self, 'utf8'))
// Wer die Ausgabe früh schließt (`| head`), hat genug gelesen.
process.stdout.on('error', (error) => {
  if (!('code' in error) || error.code !== 'EPIPE') throw error
})
if (err) process.stderr.write(`${err}\n`)
if (out) process.stdout.write(`${out}\n`)
process.exitCode = exitCode
