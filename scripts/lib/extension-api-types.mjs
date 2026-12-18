// Die Typen von `@minimap/extension-api` ohne das Repository (erweiterungen/13): `packages/extension-api/index.d.ts`
// gibt die Typen des Hosts aus `src/shared/` weiter (eine Quelle). Das Gerüst einer Erweiterung bekommt das Paket
// als Kopie unter `vendor/extension-api/` (`scaffold_extension`); dort gibt es kein `src/`. Darum erzeugt diese Datei
// aus denselben Quellen die Deklarationen, die die API erreicht, als `packages/extension-api/types/shared/…`.
// Erzeugt werden sie im Test `tests/lint/typenpaket.test.ts` (mit `MINIMAP_API_TYPES=write` geschrieben), nicht beim
// Bauen der App: Die App bringt die fertigen Dateien mit.
import { dirname, join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'

/** Was `packages/extension-api/index.d.ts` aus `src/shared/` weitergibt. */
const ENTRIES = ['extension-api/api.ts', 'contract/events/index.ts', 'extension-api/guards.ts']

const HEADER = '// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.\n'

/**
 * Der Katalog der Oberfläche gehört nicht zur API v1; Helfer des Hosts nennen ihn nur in ihren Parametern. Er steht
 * darum als loser Typ da, damit sich das Paket nicht mit jedem Text der Oberfläche ändert.
 */
const CATALOG = 'shared/i18n/de/index.d.ts'
const CATALOG_STUB = [
  '/** Der Katalog der Oberfläche gehört nicht zur API v1 (scripts/lib/extension-api-types.mjs). */',
  'export interface Messages {',
  '    readonly [key: string]: Messages;',
  '}',
  'export declare const de: Messages;',
  ''
].join('\n')

/**
 * Was der Compiler nicht als Deklaration ausgibt (Module mit Fehlern beim Erzeugen, etwa zu große abgeleitete Typen):
 * je Ziel die Namen, die Deklarationen daraus importieren. Sie gehören nicht zur API v1 und stehen als `unknown` da.
 */
function stubsFor(reached, has) {
  const stubs = new Map()
  for (const [file, text] of reached)
    for (const match of text.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'(\.[^']+)'/g)) {
      const target = resolve(dirname(file), match[2])
      if (has(target)) continue
      const names = match[1].split(',').map((name) =>
        name
          .replace(/\btype\b/, '')
          .split(/\bas\b/)[0]
          .trim()
      )
      stubs.set(target, new Set([...(stubs.get(target) ?? []), ...names.filter(Boolean)]))
    }
  return new Map(
    [...stubs].map(([target, names]) => [
      target,
      `/** Nicht Teil der API v1 (scripts/lib/extension-api-types.mjs). */\n${[...names]
        .sort()
        .map((name) => `export type ${name} = unknown;`)
        .join('\n')}\n`
    ])
  )
}

/** Die Ziele relativer Importe einer Deklaration, als Pfade ohne Endung. */
function importsOf(text, file) {
  return [...text.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)].map((match) =>
    resolve(dirname(file), match[1]).replace(/\.(js|ts)$/, '')
  )
}

/**
 * Die Deklarationen, die die API erreicht: Pfad unter `types/` (`shared/…`) → Text. Folgt nur relativen Importen;
 * fremde Pakete (nur `valibot`) bleiben Importe und stehen als Peer-Abhängigkeit im Paket.
 */
export function extensionApiTypes(root) {
  const shared = join(root, 'src', 'shared')
  const emitted = new Map()
  const program = ts.createProgram(
    ENTRIES.map((entry) => join(shared, entry)),
    {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      strict: true,
      declaration: true,
      emitDeclarationOnly: true,
      skipLibCheck: true,
      types: [],
      lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
      rootDir: root,
      outDir: join(root, '.extension-api-types')
    }
  )
  program.emit(undefined, (file, text) => {
    emitted.set(resolve(file).replace(/\.d\.ts$/, ''), text)
  })
  const out = join(root, '.extension-api-types')
  const queue = ENTRIES.map((entry) => join(out, 'src', 'shared', entry).replace(/\.ts$/, ''))
  const reached = new Map()
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const key = [file, join(file, 'index')].find((candidate) => emitted.has(candidate))
    if (!key || reached.has(key)) continue
    const text = emitted.get(key)
    reached.set(key, text)
    queue.push(...importsOf(text, key))
  }
  const stubs = stubsFor(reached, (target) => reached.has(target) || reached.has(join(target, 'index')))
  const types = new Map()
  for (const [file, text] of [...reached, ...stubs].sort(([a], [b]) => a.localeCompare(b))) {
    const path = relative(join(out, 'src'), `${file}.d.ts`).split(sep).join('/')
    types.set(path, HEADER + (path === CATALOG ? CATALOG_STUB : text))
  }
  return types
}
