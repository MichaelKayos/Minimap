// Prüft die Belege einer Diagrammdatei am Projekt: Gibt es die Zeile, was steht dort, und hat sich die Datei seit dem
// Stand des Diagramms geändert? Liest nur. Ob ein Beleg fehlt oder veraltet ist, entscheidet die Regel des C4-Kerns.
import { execFile } from 'node:child_process'
import { readFile, realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative } from 'node:path'
import { promisify } from 'node:util'
import { readSourceState } from '../../src/shared/interactions/c4/evidence.ts'
import { sourceOf } from '../../src/shared/interactions/c4/source.ts'

const run = promisify(execFile)

/** So viel vom Text einer belegten Zeile reicht, um zu sehen, ob sie die Aussage trägt. */
const MAX_TEXT = 160

/**
 * Die Dateien unter `root`, die im Arbeitsordner anders sind als in `revision`, auch noch nicht eingecheckte. Kennt der
 * Klon die Revision nicht (flacher Klon) oder gibt es kein Git, sagt `state` das: Dann ist nichts über Änderungen bekannt.
 */
export async function changedSince(root, revision) {
  const git = async (...args) => {
    const options = { windowsHide: true, timeout: 30_000, maxBuffer: 64 * 1024 * 1024 }
    const { stdout } = await run('git', ['-C', root, '-c', 'core.fsmonitor=false', ...args], options)
    return stdout
  }
  const list = (text) => text.split('\0').filter(Boolean)
  try {
    await git('rev-parse', '--is-inside-work-tree')
  } catch {
    return { state: 'no_git' }
  }
  try {
    const commit = await git('rev-parse', '--verify', '--quiet', '--end-of-options', `${revision}^{commit}`)
    const [changed, added] = await Promise.all([
      git('diff', '--name-only', '-z', '--relative', '--no-renames', '--no-ext-diff', commit.trim(), '--'),
      git('ls-files', '-z', '--others', '--exclude-standard')
    ])
    return { state: 'known', paths: new Set([...list(changed), ...list(added)]) }
  } catch {
    return { state: 'unknown_revision' }
  }
}

/** Die Zeilen einer Datei im Projekt, oder warum es sie nicht gibt. */
async function linesOf(root, path) {
  try {
    const file = await realpath(join(root, path))
    const inside = relative(root, file)
    if (inside.startsWith('..') || isAbsolute(inside)) return { problem: 'outside_project' }
    if (!(await stat(file)).isFile()) return { problem: 'no_file' }
    const lines = (await readFile(file, 'utf8')).split(/\r?\n/)
    if (lines.at(-1) === '') lines.pop()
    return { lines }
  } catch {
    return { problem: 'no_file' }
  }
}

async function readSource(root, place, changes) {
  if (!place) return { problem: 'invalid_source' }
  const { lines, problem } = await linesOf(root, place.path)
  if (!lines) return { problem }
  // Ist über Änderungen nichts bekannt, meldet `changes` das einmal, statt jeden Beleg für veraltet zu erklären.
  const unchanged = changes.state !== 'known' || !changes.paths.has(place.path)
  const state = readSourceState(lines.length, place.line, unchanged)
  return state === 'missing' ? { problem: 'no_such_line' } : { state, text: (lines[place.line - 1] ?? '').trim() }
}

/** Die Belege aller Diagramme: jeder mit dem Text seiner Zeile, dazu die fehlenden und die veralteten für sich. */
export async function checkSources(document, root, changesOf = changedSince) {
  const home = await realpath(root)
  const changes = await changesOf(home, document.revision)
  const sources = []
  const missingSources = []
  const staleSources = []
  for (const [diagram, { sources: all }] of document.diagrams)
    for (const { id, source } of all) {
      if (source === undefined) continue
      const { problem, state, text = '' } = await readSource(home, sourceOf(source), changes)
      if (problem) {
        missingSources.push({ diagram, id, source, problem })
        continue
      }
      sources.push({
        diagram,
        id,
        source,
        text: text.slice(0, MAX_TEXT),
        ...(!/\p{L}/u.test(text) && { hint: 'line_without_words' })
      })
      if (state === 'stale') staleSources.push({ diagram, id, source })
    }
  return {
    changes: { since: document.revision, state: changes.state },
    missingSources,
    staleSources,
    checkedSources: sources.length + missingSources.length,
    sources
  }
}
