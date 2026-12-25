/**
 * Die Klassen der Oberfläche (oberflaechen-architektur/16 bis 18, A13, A17): liest die Liste
 * `scripts/quality/app-frame/classes.json` und die Importe unter `src/renderer/src/` und rechnet die Verstöße aus. Zonen
 * und Ausgangslisten kommen aus `scripts/lib/app-frame.mjs`, wie im Lauf von fallow. Geprüft in `rahmen-liste.test.ts`
 * und `importeure-der-rahmen-stores.test.ts`; die Rechnung nimmt ihre Daten als Argument, damit der Test jeden Verstoß an
 * einer Probe zeigen kann.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path/posix'
import ts from 'typescript'
import * as v from 'valibot'
import { areaFilesOf, frameZones, readFrameLists } from '../../scripts/lib/app-frame.mjs'
import { rendererSources } from './quellen'

const LISTS = 'scripts/quality/app-frame'

/** Die drei Orte, für die die Liste gilt; `.css` daneben hat keine Klasse. */
const LISTED = /^src\/renderer\/src\/(stores\/.+\.ts|composables\/.+\.ts|components\/dialogs\/.+\.vue)$/
const Classes = v.strictObject({
  frame: v.array(v.string()),
  common: v.array(v.string()),
  neutralShared: v.array(v.string())
})

/**
 * Klasse → Dateien vom Projekt aus; `common` heißt in Plan und Doku „gemeinsam“. Ohne Eintrag: Bereich. `neutralShared`
 * nennt, was unter `src/shared` keinem Bereich gehört (Nachzählung, „Unter `src/shared`“); ein Eintrag mit `/` am Ende
 * gilt für den ganzen Ordner. Auch dort gilt: ohne Eintrag Bereich.
 */
type Classes = v.InferOutput<typeof Classes>
/** Datei → die Dateien, die sie importiert (auch Typen und `import()`), vom Projekt aus. */
export type Imports = ReadonlyMap<string, readonly string[]>

export const readClasses = (): Classes => v.parse(Classes, JSON.parse(readFileSync(`${LISTS}/classes.json`, 'utf8')))

const areaFiles = areaFilesOf(readFrameLists())

/** Der Name der Zone jeder Datei, wie ihn fallow bestimmt: die erste, deren Muster passt. */
function zonesFor(classes: Classes): (file: string) => string | undefined {
  const zones = frameZones(classes, areaFiles).map(({ name, patterns }) => ({
    name,
    files: new Set(patterns),
    folders: patterns.filter((pattern) => pattern.endsWith('/**')).map((pattern) => pattern.slice(0, -'**'.length))
  }))
  return (file) =>
    zones.find(({ files, folders }) => files.has(file) || folders.some((folder) => file.startsWith(folder)))?.name
}

function target(from: string, name: string): string {
  const base = join(dirname(from), name.replace(/\?.*$/, ''))
  const isFile = (path: string) => existsSync(path) && statSync(path).isFile()
  return [base, `${base}.ts`, `${base}/index.ts`].find(isFile) ?? base
}

/** Die relativen Importe jeder Datei der Oberfläche; einen Alias gibt es dort nicht. */
export function readImports(): Imports {
  return new Map(
    rendererSources
      .filter(({ file }) => /\.(ts|vue)$/.test(file))
      .map(({ file, text }) => {
        const script = file.endsWith('.vue')
          ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n')
          : text
        const names = ts.preProcessFile(script, true, true).importedFiles.map(({ fileName }) => fileName)
        const relative = names.filter((name) => name.startsWith('.'))
        return [file, [...new Set(relative.map((name) => target(file, name)))].sort()]
      })
  )
}

/** Gelistete Dateien, die es nicht gibt, die nicht unter die Liste fallen oder die zweimal darin stehen. */
export function brokenEntries(
  { frame, common }: Pick<Classes, 'frame' | 'common'>,
  files: ReadonlySet<string>
): string[] {
  const all = [...frame, ...common]
  return all.filter((file, index) => !files.has(file) || !LISTED.test(file) || all.indexOf(file) !== index)
}

const isArea = (zone: string | undefined): boolean => zone === 'area' || zone === 'frame-area-files'

/**
 * Die zwei neutralen Dateien, die Bereiche importieren dürfen, weil sie die App zusammensetzen: der Einstieg und die Liste
 * der Kern-Erweiterungen.
 */
export const NEUTRAL_INTO_AREA: ReadonlySet<string> = new Set([
  'src/renderer/src/main.ts',
  'src/renderer/src/plugins/index.ts'
])

/**
 * Importe einer neutralen Datei der Oberfläche in einen Bereich, als `<von> → <nach>`: der als gemeinsam gelisteten und
 * der Ordner für alle (`util/`, `menus/`, `errors/`, `app/` …). Über sie käme der Rahmen sonst ungesehen an einen Bereich;
 * fallow prüft die Zone `neutral` nur als Ziel. Ausgenommen sind die Dateien aus `except`.
 */
export function neutralIntoArea(classes: Classes, imports: Imports, except = NEUTRAL_INTO_AREA): string[] {
  const zoneOf = zonesFor(classes)
  return [...imports]
    .filter(([from]) => zoneOf(from) === 'neutral' && !except.has(from))
    .flatMap(([from, targets]) => targets.filter((to) => isArea(zoneOf(to))).map((to) => `${from} → ${to}`))
}

/**
 * Importe des Rahmens in einen Bereich, als `<von> → <nach>`: in Komponenten, reine Module, Stores, Composables und
 * Fachmodule aus `src/shared`, die weder als Rahmen noch als gemeinsam oder neutral gelistet sind. Die Fachdateien im
 * Ordner des Rahmens zählen auf beiden Seiten: ihre Importe in Bereiche und die Importe des Rahmens in sie.
 */
export function frameIntoUnlisted(classes: Classes, imports: Imports): string[] {
  const zoneOf = zonesFor(classes)
  return [...imports].flatMap(([from, targets]) => {
    const zone = zoneOf(from)
    if (zone !== 'frame' && zone !== 'frame-area-files') return []
    return targets
      .filter((to) => zoneOf(to) === 'area' || (zone === 'frame' && zoneOf(to) === 'frame-area-files'))
      .map((to) => `${from} → ${to}`)
  })
}

/**
 * Importe von außerhalb des Rahmens in einen Store der Klasse Rahmen, als `<von> → <store>` (oberflaechen-architektur/18,
 * A17). Außerhalb ist jede Datei, die nicht zur Zone des Rahmens gehört: Bereiche samt den Renderer-Teilen der
 * Erweiterungen und den Fachdateien im Ordner des Rahmens, Gemeinsames und der Host der Erweiterungen.
 */
export function frameStoreImporters(classes: Classes, imports: Imports): string[] {
  const zoneOf = zonesFor(classes)
  const stores = new Set(classes.frame.filter((file) => file.startsWith('src/renderer/src/stores/')))
  return [...imports].flatMap(([from, targets]) =>
    zoneOf(from) === 'frame' ? [] : targets.filter((to) => stores.has(to)).map((to) => `${from} → ${to}`)
  )
}
