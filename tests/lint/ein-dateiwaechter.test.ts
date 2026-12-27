// Ein Dateiwächter je Wurzel (architecture/137): `watch` des Adapters ruft nur der Verteiler (`createWatchHubs` in
// src/main/environment/watch-hub.ts). Wer den Adapter importieren darf, regelt ESLint (`no-restricted-imports`, nur
// der Zusammenbau, architecture/91, Probe in grenzen.test.ts); hier steht, dass der Zusammenbau ihn nur dem Verteiler
// gibt und niemand sonst einen Wächter des Adapters baut.
import { describe, expect, it } from 'vitest'
import { sources } from './quellen'

const ADAPTER = /from '[./]*(?:adapters\/)?chokidar\/file-watcher'/
const HUB = 'src/main/environment/watch-hub.ts'

/** Zeilen ohne Kommentare. */
const code = (text: string): string[] => text.split('\n').filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))

/** Was eine Datei mit dem Adapter macht, außer ihn dem Verteiler zu geben. */
function bypasses(file: string, text: string): string[] {
  const lines = code(text)
  const imported = lines.find((line) => ADAPTER.test(line) && !/^\s*import type/.test(line))
  const built = lines.filter((line) => /\bchokidarFileWatcher\(/.test(line) && !/^\s*export function/.test(line))
  const found = built.map(() => `${file}: baut einen Wächter des Adapters`)
  if (!imported || !/\bfileWatcher\b/.test(imported)) return found
  const uses = lines.filter((line) => /\bfileWatcher\b/.test(line) && !ADAPTER.test(line))
  return [
    ...found,
    ...uses
      .filter((line) => !/createWatchHubs\(\{ watcher: fileWatcher\b/.test(line))
      .map(() => `${file}: reicht den Wächter des Adapters am Verteiler vorbei`)
  ]
}

describe('Ein Dateiwächter je Wurzel (architecture/137)', () => {
  it('der Zusammenbau gibt den Wächter des Adapters nur dem Verteiler', () => {
    const main = sources.filter(({ file }) => file.startsWith('src/') && file !== HUB)
    const adapter = 'src/main/adapters/chokidar/file-watcher.ts'
    expect(main.filter(({ file }) => file !== adapter).flatMap(({ file, text }) => bypasses(file, text))).toEqual([])
  })

  it('der Zusammenbau nutzt den Adapter, also prüft der Test etwas', () => {
    const users = sources.filter(({ text }) => /createWatchHubs\(\{ watcher: fileWatcher\b/.test(text))
    expect(users.map(({ file }) => file).sort()).toEqual(['src/main/app/host-parts.ts', 'src/main/app/inbox-stdio.ts'])
  })

  it('scheitert an einer Probe, die den Adapter am Verteiler vorbei reicht', () => {
    const probe = [
      "import { fileWatcher } from '../adapters/chokidar/file-watcher'",
      'export const parts = { watcher: fileWatcher }'
    ].join('\n')
    expect(bypasses('src/main/app/probe.ts', probe)).toEqual([
      'src/main/app/probe.ts: reicht den Wächter des Adapters am Verteiler vorbei'
    ])
  })

  it('scheitert an einer Probe, die selbst einen Wächter des Adapters baut', () => {
    const probe = [
      "import { chokidarFileWatcher } from '../adapters/chokidar/file-watcher'",
      'export const watcher = chokidarFileWatcher()'
    ].join('\n')
    expect(bypasses('src/main/app/probe.ts', probe)).toEqual(['src/main/app/probe.ts: baut einen Wächter des Adapters'])
  })

  it('lässt den Weg über den Verteiler durch', () => {
    const probe = [
      "import { fileWatcher, realPathOf } from '../adapters/chokidar/file-watcher'",
      'export const watcher = createWatchHubs({ watcher: fileWatcher, realpath: realPathOf })'
    ].join('\n')
    expect(bypasses('src/main/app/probe.ts', probe)).toEqual([])
  })
})
