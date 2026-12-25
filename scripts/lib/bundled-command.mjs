// Startet einen Befehl, dessen Module aus der App ohne Endung importieren: Node lädt sie so nicht, darum bündelt rolldown
// ihn wie `minimap` und `inbox` in einen Wegwerfordner.
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Lädt das Bündeln erst beim Aufruf: Fehlen die Pakete, sagt ein Satz, was zu tun ist, statt eines Stapels. */
async function bundler() {
  try {
    return (await import('./node-sea.mjs')).bundleProgram
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND') return undefined
    throw error
  }
}

/** Ruft die Funktion `name` der Datei `input` mit den Argumenten des Prozesses und dem Arbeitsordner auf und gibt ihr Ergebnis aus. */
export async function runBundled(input, name) {
  const bundleProgram = await bundler()
  if (!bundleProgram) {
    console.error('Die Pakete des Projekts fehlen. Erst npm ci, dann noch einmal.')
    process.exitCode = 1
    return
  }
  const folder = mkdtempSync(join(tmpdir(), 'minimap-befehl-'))
  try {
    const program = join(folder, 'befehl.cjs')
    await bundleProgram(input, program)
    const { out, err, exitCode } = await createRequire(import.meta.url)(program)[name](
      process.argv.slice(2),
      realpathSync(process.cwd())
    )
    if (out) console.log(out)
    if (err) console.error(err)
    process.exitCode = exitCode
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
