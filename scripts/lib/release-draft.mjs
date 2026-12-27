// Teil-Entwurf und Nachliefern eines Beta-Releases (release-workflow/07, Entscheidungen 27 und 28):
// welche Systeme im gesammelten Ordner liegen und was der Job `release` mit einem schon vorhandenen
// Release derselben Version tut. Ergebnisse statt Ausnahmen: `{ problem }` mit deutscher Meldung.
import { packageFileName } from './ci-package.mjs'

/**
 * Die Systeme eines Release in fester Reihenfolge: Kennung im Workflow und Plattform von Node.
 * @type {[string, string][]}
 */
const SYSTEMS = [
  ['windows', 'win32'],
  ['macos', 'darwin'],
  ['linux', 'linux']
]

/** Die Zeile, an der der Job `release` einen Entwurf seines eigenen Laufs erkennt. */
export function runMarker(runId) {
  return `<!-- pakete-run: ${runId} -->`
}

/** Welche Pakete von `version` und `sha` unter `names` liegen; mindestens eines, sonst `{ problem }`. */
export function releaseParts(names, version, sha) {
  const found = new Set(names)
  const has = ([, platform]) => found.has(packageFileName(platform, version, sha))
  const present = SYSTEMS.filter(has).map(([system]) => system)
  if (present.length === 0) return { problem: `Kein Paket der Version ${version} (${sha}) gefunden.` }
  const missing = SYSTEMS.filter((entry) => !has(entry)).map(([system]) => system)
  return { present, missing }
}

/**
 * Was mit einem Release zum Tag `tag` geschieht, aus der Liste aller Releases (`gh api …/releases`):
 * keines → `create`; ein Entwurf dieses Laufs → `update`; veröffentlicht, fremder Entwurf oder
 * mehrere → `{ problem }`.
 */
export function draftPlan(releases, tag, runId) {
  const same = releases.filter((release) => release.tag_name === tag)
  if (same.length === 0) return { mode: 'create' }
  if (same.length > 1) return { problem: `Zum Tag ${tag} gibt es ${same.length} Releases.` }
  const [release] = same
  if (!release.draft) return { problem: `Das Release ${tag} ist schon veröffentlicht.` }
  if (!(release.body ?? '').includes(runMarker(runId)))
    return { problem: `Den Entwurf ${tag} hat ein anderer Lauf angelegt, nicht ${runId}.` }
  return { mode: 'update' }
}
