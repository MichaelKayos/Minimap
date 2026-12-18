/**
 * Für die Projekte ohne Isolation (`setup-dom.ts`, `setup-renderer-node.ts`, infrastructure/27): ob die laufende Testdatei
 * Module durch Attrappen ersetzt (`vi.mock`, `vi.doMock`), selbst oder in einer Hilfe, die sie aus `tests/` lädt (etwa
 * `terminal-pane.testutil.ts`). Eine solche Datei braucht frische Module, sonst hingen davor geladene noch am echten
 * Modul, und danach bekäme die nächste Datei ihre Attrappen.
 */
import { expect } from 'vitest'

// Die Tests der Oberfläche kennen keine Node-Typen (tsconfig.web.json); `process.getBuiltinModule` gibt es seit Node 22.
declare const process: {
  getBuiltinModule(id: 'node:fs'): {
    readFileSync(path: string, encoding: 'utf8'): string
    existsSync(path: string): boolean
  }
  getBuiltinModule(id: 'node:path'): {
    resolve(...paths: string[]): string
    dirname(path: string): string
  }
}

const mocking = /\bvi\.(doMock|mock)\(/
// `from '…'` und `import '…'`: Eine Hilfe, die eine Datei nur für ihre Wirkung lädt, kann ebenso Attrappen setzen.
const imports = /\b(?:from|import)\s+'((?:\.{1,2}\/|@tests\/)[^']+)'/g

/** Die Hilfen aus `tests/`, die `source` im Ordner `folder` lädt, als Pfade. */
function helpersOf(source: string, folder: string, tests: string): string[] {
  const { resolve } = process.getBuiltinModule('node:path')
  const { existsSync } = process.getBuiltinModule('node:fs')
  return [...source.matchAll(imports)]
    .map(([, specifier = '']) =>
      specifier.startsWith('@tests/') ? resolve(tests, specifier.slice(7)) : resolve(folder, specifier)
    )
    .map((path) => (path.endsWith('.ts') ? path : `${path}.ts`))
    .filter((path) => path.startsWith(tests) && existsSync(path))
}

export function mocksModules(start = expect.getState().testPath): boolean {
  if (start === undefined) throw new Error('Keine laufende Testdatei')
  const { readFileSync } = process.getBuiltinModule('node:fs')
  const { resolve, dirname } = process.getBuiltinModule('node:path')
  const tests = resolve(start.slice(0, start.replaceAll('\\', '/').lastIndexOf('/tests/') + 7))
  const seen = new Set<string>()
  const open = [resolve(start)]
  for (let path = open.pop(); path !== undefined; path = open.pop()) {
    if (seen.has(path)) continue
    seen.add(path)
    const source = readFileSync(path, 'utf8')
    if (mocking.test(source)) return true
    open.push(...helpersOf(source, dirname(path), tests))
  }
  return false
}
