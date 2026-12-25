// Die Handyseite von Remote Control (remote-control/03) läuft im Browser des Handys, ohne `window.minimap`. Ihre eigenen
// Importe prüft die Zone `renderer-phone` in .fallowrc.jsonc. Hier die ganze Hülle: Auch was sie von der App mitnutzt
// (Komponenten, Composables, reine Module), zieht weder einen Store noch den Zugang des Fensters mit.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'

const ENTRY = 'src/renderer/src/phone/main.ts'
/** Stores, `app/` mit `window.minimap`, der Transport dahinter, Preload und Hauptprozess, dazu ihre Pakete. */
const FORBIDDEN =
  /^src\/((renderer\/src\/(stores|app)|preload|main)\/|shared\/contract\/(client|frames|frame-transport)\.ts$)/
const FORBIDDEN_PACKAGES = /^(pinia|electron)(\/|$)/

const isFile = (path: string): boolean => existsSync(path) && statSync(path).isFile()

function importsOf(file: string): string[] {
  const text = readFileSync(file, 'utf8')
  const scripts = file.endsWith('.vue')
    ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]!).join('\n')
    : text
  return ts.preProcessFile(scripts, true, true).importedFiles.map(({ fileName }) => fileName)
}

/** Die Datei hinter einem relativen Import, vom Projekt aus. */
function target(from: string, name: string): string | undefined {
  const base = resolve(dirname(from), name.replace(/\?.*$/, ''))
  const found = [base, `${base}.ts`, join(base, 'index.ts')].find(isFile)
  return found && relative('.', found).split(sep).join('/')
}

/** Alles, was `entry` erreicht, Dateien wie Pakete, mit dem Weg dorthin. Auch Typen zählen. */
function hull(entry: string) {
  const reached = new Map<string, string>([[entry, entry]])
  const unresolved: string[] = []
  // Eine Map läuft über Einträge weiter, die beim Durchlauf dazukommen; Pakete und Stile führen nicht weiter.
  for (const [file, way] of reached) {
    for (const name of /^src\/.*\.(ts|vue)$/.test(file) ? importsOf(file) : []) {
      const next = name.startsWith('.') ? target(file, name) : name
      if (next === undefined) unresolved.push(`${file} → ${name}`)
      else if (!reached.has(next)) reached.set(next, `${way} → ${next}`)
    }
  }
  return { reached, unresolved }
}
const forbidden = ({ reached }: ReturnType<typeof hull>): string[] =>
  [...reached].filter(([name]) => FORBIDDEN.test(name) || FORBIDDEN_PACKAGES.test(name)).map(([, way]) => way)

it('nutzt weder Stores noch den Zugang des Fensters, auch nicht über Umwege', { timeout: 30_000 }, () => {
  const phone = hull(ENTRY)
  expect(phone.unresolved).toEqual([])
  expect(phone.reached.has('src/renderer/src/components/sessions/WaitingCard.vue')).toBe(true)
  expect(forbidden(phone)).toEqual([])
})

it('erkennt einen Store hinter einer Komponente', { timeout: 30_000 }, () => {
  const found = forbidden(hull('src/renderer/src/components/sessions/RemoteControl.vue'))
  expect(found.some((way) => way.includes('src/renderer/src/stores/native-chat.ts'))).toBe(true)
  expect(found.some((way) => way.endsWith('pinia'))).toBe(true)
})
