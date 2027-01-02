// npm run lint:liste [-- <Pfad> …] [--ohne-typen]
// Die Arbeitsliste für besseren Code (quality/41): oxlint mit den Regeln aus `.oxlintrc.verbesserung.json`, alle als Warnung.
// Schreibt artifacts/lint-liste/liste.md und liste.json, die Übersicht auch auf die Konsole und, wenn gesetzt, an
// `$GITHUB_STEP_SUMMARY`. Kein Tor: Exit 0 auch mit Warnungen, 1 nur, wenn oxlint selbst scheitert.
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import * as v from 'valibot'
import { isSmallMachine } from '../lib/machine-queue.mjs'
import { alsMarkdown, listeAus, uebersicht } from './liste.ts'

const wurzel = resolve(import.meta.dirname, '../..')
const KONFIGURATION = '.oxlintrc.verbesserung.json'
const Konfiguration = v.looseObject({ rules: v.record(v.string(), v.unknown()) })
const Ausgabe = v.object({
  diagnostics: v.array(
    v.object({
      code: v.string(),
      message: v.string(),
      filename: v.string(),
      labels: v.array(v.object({ span: v.object({ line: v.number() }) }))
    })
  )
})

const argumente = process.argv.slice(2)
const pfade = argumente.filter((eins) => !eins.startsWith('--'))
// `tsgolint` braucht über 5 GB; auf einem kleinen Rechner nähme es der App den Speicher.
const ohneTypen = argumente.includes('--ohne-typen') || isSmallMachine()
const ordner = join(wurzel, 'artifacts', 'lint-liste')
mkdirSync(ordner, { recursive: true })

const { rules, ...rest } = v.parse(Konfiguration, JSON.parse(readFileSync(join(wurzel, KONFIGURATION), 'utf8')))
// Die Fassung für diesen Lauf: Ohne Typen meldeten die typbasierten Regeln nichts und gälten als erledigt.
const konfiguration = join(ordner, 'oxlint.json')
writeFileSync(konfiguration, JSON.stringify({ ...rest, rules, options: { typeAware: !ohneTypen } }))

const { status, stdout, stderr } = spawnSync(
  process.execPath,
  ['node_modules/oxlint/bin/oxlint', '-c', konfiguration, '-f', 'json', ...(pfade.length > 0 ? pfade : ['src'])],
  { cwd: wurzel, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }
)
if (status !== 0) {
  console.error(`oxlint scheitert (Exit ${status}): ${stderr || stdout.slice(0, 2000)}`)
  process.exitCode = 1
} else {
  const { diagnostics } = v.parse(Ausgabe, JSON.parse(stdout))
  const liste = listeAus(diagnostics, Object.keys(rules), pfade.length === 0 && !ohneTypen)
  writeFileSync(join(ordner, 'liste.md'), alsMarkdown(liste))
  writeFileSync(join(ordner, 'liste.json'), JSON.stringify(liste, undefined, 2))
  const text = uebersicht(liste)
  console.log(text)
  if (ohneTypen)
    console.log('\nOhne die typbasierten Regeln. Die volle Liste erzeugt der Workflow „Entwicklungsmetriken“.')
  console.log('\nListe zum Abhaken: artifacts/lint-liste/liste.md')
  const zusammenfassung = process.env['GITHUB_STEP_SUMMARY']
  if (zusammenfassung) appendFileSync(zusammenfassung, `## Verbesserungsliste des Linters\n\n${text}\n`)
}
