// Schreibt den festen englischen Text eines Beta-Release-Entwurfs (release-workflow/06, 07).
// Der Job `release` in pakete.yml gibt ihn an `gh release create` oder `gh release edit` (`--notes-file`).
//
// `node scripts/package/release-notes.mjs <Version> <voller Commit-SHA> <Besitzer>/<Repository> <Lauf-ID> [<fehlend>]`
// `<fehlend>` sind die Systeme ohne Paket, mit Komma getrennt (`macos` oder `windows,macos`), wie sie der Job
// `sammeln` ausgibt; leer heißt alle da. Bei falscher Angabe Exit-Code 1.
import { releaseNotes } from '../lib/release-notes.mjs'

const [version, commit, repo, runId, missing = ''] = process.argv.slice(2)
const notes = releaseNotes({ version, commit, repo, runId, missing: missing.split(',').filter(Boolean) })
if ('problem' in notes) {
  console.error(`Text des Releases: ${notes.problem}`)
  process.exit(1)
}
process.stdout.write(notes.text)
