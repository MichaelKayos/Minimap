import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { sources } from './quellen'
import { describe, expect, it } from 'vitest'

// Pfade des Hauptprozesses zur Laufzeit (architecture/106, Schritt 1 – Nachtrag):
// Electron Vite bündelt src/main in eine Datei. `import.meta.dirname` ist darum der
// Ordner des Bündels (`main` in package.json, also out/main), nicht der Ordner der
// Quelldatei. Wer eine Datei verschiebt, darf solche Pfade nicht mitverschieben.

/**
 * Was der Build neben dem Hauptprozess ablegt und der Hauptprozess lädt: der Ordner der Oberfläche (security/06), der
 * Preload, die Handyseite (remote-control/03, vite.config.phone.ts), der Einstieg des Erweiterungs-Host-Prozesses
 * (erweiterungen/12, `mainInputs` in electron.vite.config.ts) und das Hauptbündel selbst, mit dem Electron beim Entwickeln die MCP-Prozesse startet (Spec-Review P1-9).
 */
const BUILD_FILES = [
  'out/renderer',
  'out/phone',
  'out/preload/index.cjs',
  'out/main/extension-host.js',
  'out/main/index.js'
]

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { main: string }
const bundleDir = resolve(dirname(pkg.main))

interface Use {
  file: string
  text: string
  target: string | null
}

/** Jede Stelle mit `import.meta.dirname` oder `__dirname`, mit dem Pfad, falls sie ihn mit `join`/`resolve` bildet. */
function uses(): Use[] {
  return sources
    .filter(({ file }) => /^src\/(main|preload)\/.*\.(ts|mts|cts)$/.test(file))
    .flatMap(({ file, text: code }) => {
      return [...code.matchAll(/import\.meta\.dirname|__dirname/g)].map((match) => {
        const rest = code.slice(match.index)
        const joined = /^(?:import\.meta\.dirname|__dirname)\s*,\s*'([^']+)'\s*\)/.exec(rest)
        const before = code.slice(0, match.index).trimEnd()
        const viaJoin = /(?:join|resolve)\($/.test(before)
        return {
          file,
          text: rest.split('\n')[0] ?? '',
          target: viaJoin && joined?.[1] !== undefined ? joined[1] : null
        }
      })
    })
}

describe('Pfade relativ zum Bündel des Hauptprozesses', () => {
  const found = uses()

  it('findet die bekannten Stellen (Seite der App und Preload)', () => {
    expect(found.length).toBeGreaterThan(0)
  })

  it('bildet jeden Pfad mit join/resolve und einem festen Text', () => {
    const loose = found.filter((use) => use.target === null).map((use) => `${use.file}: ${use.text}`)
    expect(loose).toEqual([])
  })

  it('zeigt von out/main aus auf eine Datei des Builds', () => {
    const wrong = found
      .flatMap((use) => (use.target === null ? [] : [{ use, target: use.target }]))
      .map(({ use, target }) => ({ use, built: relative('.', resolve(bundleDir, target)).split('\\').join('/') }))
      .filter(({ built }) => !BUILD_FILES.includes(built))
      .map(({ use, built }) => `${use.file}: '${use.target}' führt zu ${built}`)
    expect(wrong).toEqual([])
  })
})
