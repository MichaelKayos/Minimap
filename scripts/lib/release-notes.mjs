// Der feste Text eines Beta-Releases (release-workflow/06, Entscheidungen 17 und 24): englisch,
// mit Version, Commit, Hinweisen zu SmartScreen und Gatekeeper, Prüfsummen und Herkunft. Wer
// veröffentlicht, ergänzt den Inhalt im Entwurf von Hand. Fehlt ein System, nennt der Text es (release-workflow/07,
// Entscheidung 27); die letzte Zeile trägt die Lauf-ID, an der ein erneuter Lauf seinen Entwurf erkennt.
// Ergebnisse statt Ausnahmen: `{ problem }`.
import { runMarker } from './release-draft.mjs'

const VERSION = /^\d+\.\d+\.\d+-[0-9A-Za-z.-]+$/
const COMMIT = /^[0-9a-f]{40}$/
const REPO = /^[\w.-]+\/[\w.-]+$/
const RUN_ID = /^\d+$/

/** Je System die Zeile unter „Downloads“ und sein Name im Hinweis auf fehlende Pakete. */
const SYSTEMS = new Map([
  [
    'windows',
    {
      name: 'Windows x64',
      download:
        '- **Windows x64:** `Minimap-Setup-…-x64.exe`, installs for the current user without administrator rights.'
    }
  ],
  [
    'macos',
    {
      name: 'macOS (Apple silicon)',
      download:
        '- **macOS (Apple silicon):** `Minimap-…-arm64-mac.zip`, unzip it and move `Minimap.app` to Applications.'
    }
  ],
  [
    'linux',
    {
      name: 'Linux x64',
      download: '- **Linux x64:** `Minimap-…-x86_64.AppImage`, make it executable (`chmod +x`) and run it.'
    }
  ]
])

/** Was am Aufruf nicht stimmt, oder `undefined`. */
function invalid({ version, commit, repo, runId, missing = [] }) {
  if (!VERSION.test(version ?? '')) return `Die Version ist keine Vorabversion: ${version}`
  if (!COMMIT.test(commit ?? '')) return `Der Commit ist kein voller SHA: ${commit}`
  if (!REPO.test(repo ?? '')) return `Das Repository ist nicht <Besitzer>/<Name>: ${repo}`
  if (!RUN_ID.test(String(runId ?? ''))) return `Die Lauf-ID ist keine Zahl: ${runId}`
  return missing.every((system) => SYSTEMS.has(system)) ? undefined : `Unbekanntes System: ${missing.join(', ')}`
}

/** Der Abschnitt über fehlende Systeme; leer, wenn alle da sind. */
function notIncluded(missing) {
  if (missing.length === 0) return ''
  const names = [...SYSTEMS]
    .filter(([system]) => missing.includes(system))
    .map(([, { name }]) => name)
    .join(', ')
  return `\n## Not included\n\nNot included in this build: ${names}. It may be added to this release later.\n`
}

/**
 * Der Text des Release-Entwurfs als Markdown; `repo` ist `<Besitzer>/<Name>` wie `github.repository`,
 * `runId` die ID des Laufs (`github.run_id`), `missing` die Systeme ohne Paket (`windows`, `macos`, `linux`).
 */
export function releaseNotes(input) {
  const problem = invalid(input)
  if (problem) return { problem }
  const { version, commit, repo, runId, missing = [] } = input
  const url = `https://github.com/${repo}`
  const downloads = [...SYSTEMS]
    .filter(([system]) => !missing.includes(system))
    .map(([, { download }]) => download)
    .join('\n')
  const text = `Minimap ${version} is a beta build from commit [\`${commit.slice(0, 7)}\`](${url}/commit/${commit}) (\`${commit}\`).
${notIncluded(missing)}
## Before you install

- If you installed an earlier Minimap test build, uninstall it once first. On Windows: Settings → Apps → Installed apps → Minimap → Uninstall. Your settings stay.
- Minimap does not update itself yet. To get a newer beta, download it from [Releases](${url}/releases) and install it over this one.

## Downloads

${downloads}

## The builds are not signed

Minimap has no code signing certificate yet, so your system warns you on the first start.

- **Windows SmartScreen:** in "Windows protected your PC", click **More info**, then **Run anyway**.
- **macOS Gatekeeper:** open Minimap once. When macOS refuses, go to System Settings → Privacy & Security and click **Open Anyway**. Or remove the download mark in Terminal: \`xattr -dr com.apple.quarantine /Applications/Minimap.app\`

## Verify your download

Download \`SHA256SUMS.txt\` into the folder with the package and check it:

- Linux: \`sha256sum -c SHA256SUMS.txt --ignore-missing\`
- macOS: \`shasum -a 256 -c SHA256SUMS.txt --ignore-missing\`
- Windows (PowerShell): \`Get-FileHash .\\Minimap-Setup-…-x64.exe -Algorithm SHA256\`, then compare the hash with the line in \`SHA256SUMS.txt\`.

GitHub attests that the packages were built by GitHub Actions in this repository from the commit above. Check it with the [GitHub CLI](https://cli.github.com/):

\`\`\`
gh attestation verify <file> --repo ${repo}
\`\`\`

The attestation shows where a file comes from. It does not replace a code signature.

${runMarker(runId)}
`
  return { text }
}
