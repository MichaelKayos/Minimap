// Legt ein Bild für die Beschreibung eines Pull Requests ab (`npm run pr:bild`, scripts/dev/pr-bild.mjs). Es liegt im
// eigenen Repository unter `refs/pr-bilder/<id des PRs>`, einem Verweis neben Branches und Tags: `git clone` und
// `git fetch` holen ihn nicht, kein Workflow läuft darauf, und er bleibt, wenn der Branch beim Merge gelöscht wird. Jedes
// Bild ist ein Commit auf dem vorigen; die Adresse nennt den Commit und zeigt darum immer dieselbe Fassung. Arbeitskopie,
// Index und Branch bleiben unberührt. Alles, was git tut, kommt über `git`.
import { basename, extname } from 'node:path'

/** Größer wird ein Screenshot der App nicht; wer darüber liegt, nimmt einen Ausschnitt. */
export const MAX_BYTES = 1024 * 1024

const REF = 'refs/pr-bilder'

/**
 * @typedef {{ ok: boolean, out: string, err: string }} Run Ausgabe von git, gekürzt.
 * @typedef {(args: string[], input?: string | Buffer) => Run} Git
 * @typedef {{ ok: true, markdown: string } | { ok: false, message: string }} Published
 */

/** Endung nach dem Inhalt, oder undefined, wenn GitHub die Datei nicht als Bild zeigt. @param {Buffer} data */
export function imageType(data) {
  if (data.subarray(0, 8).toString('latin1') === '\x89PNG\r\n\x1a\n') return 'png'
  if (data.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg'
  if (/^GIF8[79]a/.test(data.subarray(0, 6).toString('latin1'))) return 'gif'
  if (/^RIFF.{4}WEBP/s.test(data.subarray(0, 12).toString('latin1'))) return 'webp'
  return undefined
}

/** `owner/name` aus der Adresse des Remotes auf GitHub, sonst undefined. @param {string} url */
export function repositoryOf(url) {
  return /github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(url)?.[1]
}

/** Dateiname im Ablageort: klein, ohne Zeichen, die eine Adresse stören. @param {string} file @param {string} type */
function nameOf(file, type) {
  const slug = basename(file, extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'bild'}.${type}`
}

/**
 * Was am Aufruf nicht stimmt, sonst undefined.
 * @param {{ id?: string, alt?: string, data: Buffer }} image
 */
function problemOf({ id, alt, data }) {
  if (!/^pr-[\w-]+$/.test(id ?? '')) return '--id braucht die ID des PRs (Dateiname unter .minimap/pull-requests/)'
  if (!alt?.trim() || /[[\]\r\n]/.test(alt))
    return '--alt braucht eine Zeile, die das Bild beschreibt, ohne eckige Klammern'
  if (!imageType(data)) return 'Kein PNG, JPEG, GIF oder WebP'
  if (data.length > MAX_BYTES)
    return `Das Bild hat ${Math.ceil(data.length / 1024)} KB, erlaubt sind ${MAX_BYTES / 1024} KB`
  return undefined
}

/**
 * Legt das Bild ab und gibt die Markdown-Zeile für die Beschreibung zurück. Dasselbe Bild noch einmal schreibt nichts.
 * @param {Git} git
 * @param {{ file: string, data: Buffer, id?: string, alt?: string }} image
 * @returns {Published}
 */
export function publishImage(git, image) {
  const problem = problemOf(image)
  if (problem) return { ok: false, message: problem }
  try {
    return publish(git, image)
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}

/** @param {Git} git @param {{ file: string, data: Buffer, id?: string, alt?: string }} image @returns {Published} */
function publish(git, { file, data, id, alt = '' }) {
  const run = (/** @type {string[]} */ args, /** @type {string | Buffer | undefined} */ input = undefined) => {
    const result = git(args, input)
    if (!result.ok) throw new Error(`git ${args[0]}: ${result.err || 'ohne Meldung gescheitert'}`)
    return result.out
  }
  // `config` statt `remote get-url`: Eine Umleitung (`insteadOf`) ändert den Weg, nicht die Adresse auf GitHub.
  const repository = repositoryOf(run(['config', '--get', 'remote.origin.url']))
  if (!repository) return { ok: false, message: 'origin liegt nicht auf GitHub' }
  const ref = `${REF}/${id}`
  const parent = run(['ls-remote', 'origin', ref]).split('\t')[0]
  if (parent) run(['fetch', '--no-tags', '--no-write-fetch-head', 'origin', ref])

  const name = nameOf(file, imageType(data) ?? '')
  const blob = run(['hash-object', '-w', '--no-filters', '--stdin'], data)
  const others = parent
    ? run(['ls-tree', parent])
        .split('\n')
        .filter((line) => !line.endsWith(`\t${name}`))
    : []
  const entries = [...others.filter(Boolean), `100644 blob ${blob}\t${name}`]
  const tree = run(['mktree'], `${entries.join('\n')}\n`)
  const unchanged = parent && run(['rev-parse', `${parent}^{tree}`]) === tree
  const commit = unchanged
    ? parent
    : run(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `${id}: ${name}`])
  if (!unchanged) run(['push', 'origin', `${commit}:${ref}`])
  return { ok: true, markdown: `![${alt.trim()}](https://raw.githubusercontent.com/${repository}/${commit}/${name})` }
}
