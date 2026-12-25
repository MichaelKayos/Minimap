// Probe „Entfernen“ (erweiterungen/22), der Lauf: In einer Wegwerf-Kopie des letzten Commits (`git worktree add`) nimmt
// er eine Kern-Erweiterung und jede, die sie über `uses` nutzt, aus den drei Listen, löscht ihre eigenen Dateien und die
// bis zu einem Folgeticket geduldeten und lässt die drei Typprüfungen nacheinander laufen: Nebeneinander scheitern sie
// bei wenig Speicher ohne Exit-Code. Am Ende ist die Kopie weg; die Junction `node_modules` löst er vorher, nie
// rekursiv, sonst löschte git unter Windows ihr Ziel.
//
// Ergebnis `{ ok: true, removed, tolerated }` oder `{ reason }` aus `invalid-list`, `unknown-id`, `list-entry-missing`,
// `uses-unreadable`, `worktree-failed`, `foreign-errors` (mit `byCheck`), `check-aborted` (mit `check`, `out`) und
// `cleanup-failed` (mit dem Pfad der Junction in `out`).
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { projectChecks } from './parallel-steps.mjs'
import { CONTRACT_LIST, listedIds, MESSAGES_LIST, PLUGIN_LISTS, SHARED_LIST } from './plugin-removal-ids.mjs'
import {
  foreignErrors,
  ownFiles,
  readRemovalList,
  toleratedFiles,
  usesOf,
  withoutPlugin,
  withUsers
} from './plugin-removal.mjs'
import { runChild } from './run-child.mjs'

/** Der Pfad der Liste der eigenen Dateien ab der Wurzel. */
const REMOVAL_LIST = 'scripts/quality/plugin-removal.json'

const git = (cwd, ...args) => runChild('git', args, { cwd })

/** Liest Liste, IDs und `uses` aus dem Stand `root`; was die Probe vor der Kopie wissen muss. */
function removalPlan(root, id) {
  const read = readRemovalList(readFileSync(join(root, REMOVAL_LIST), 'utf8'))
  if ('reason' in read) return read
  const order = listedIds(readFileSync(join(root, SHARED_LIST), 'utf8')) ?? []
  if (!order.includes(id) || !read.list[id]) return { reason: 'unknown-id' }
  /** @type {Record<string, string[]>} */
  const usesById = {}
  for (const other of order) {
    const uses = usesOf(readFileSync(join(root, 'src/shared/plugins', other, 'index.ts'), 'utf8'))
    if ('reason' in uses) return uses
    usesById[other] = uses.uses
  }
  const removed = withUsers(id, usesById, order)
  const missing = removed.find((other) => !read.list[other])
  return missing ? { reason: 'unknown-id' } : { removed, list: read.list }
}

/** Nimmt die Erweiterungen `removed` in der Kopie `copy` heraus; die geduldeten Dateien, je mit Ticket. */
function removeFrom(copy, removed, list) {
  const optional = [CONTRACT_LIST, MESSAGES_LIST].filter((path) => existsSync(join(copy, path)))
  for (const path of [...PLUGIN_LISTS, ...optional]) {
    let text = readFileSync(join(copy, path), 'utf8')
    for (const id of removed) {
      const next = withoutPlugin(text, id)
      if ('reason' in next) return next
      text = next.text
    }
    writeFileSync(join(copy, path), text)
  }
  const tolerated = removed.flatMap((id) => toleratedFiles(copy, list[id]))
  const doomed = [...removed.flatMap((id) => ownFiles(copy, list[id])), ...tolerated.map(({ file }) => file)]
  for (const file of doomed) rmSync(join(copy, file), { force: true })
  return { tolerated }
}

/** Die drei Prüfungen nacheinander in `copy`, die Programme aus `tools`. */
async function runChecks(copy, tools, log) {
  const byCheck = []
  for (const step of projectChecks(process.execPath, tools, { incremental: false })) {
    log(`… ${step.project}\n`)
    const { code, out } = await runChild(step.file, [...step.args, '--pretty', 'false'], { cwd: copy })
    const files = foreignErrors(out)
    if (code !== 0 && files.length === 0) return { reason: 'check-aborted', check: step.project, out }
    if (files.length > 0) byCheck.push({ check: step.project, name: step.name, files })
  }
  return byCheck.length > 0 ? { reason: 'foreign-errors', byCheck } : { ok: true }
}

/**
 * Löst die Junction `node_modules` der Kopie, ohne ihr Ziel anzufassen. Nur „gibt es nicht“ (ENOENT) gilt als gelöst;
 * jeder andere Fehler meldet `cleanup-failed`, und die Kopie bleibt stehen.
 * @param {string} copy
 * @returns {{ ok: true } | { reason: 'cleanup-failed', out: string }}
 */
export function releaseJunction(copy) {
  const link = join(copy, 'node_modules')
  /** @type {{ reason: 'cleanup-failed', out: string }} */
  const stuck = { reason: 'cleanup-failed', out: link }
  let stat
  try {
    stat = lstatSync(link)
  } catch (error) {
    // Nur „gibt es nicht“ ist harmlos; jeder andere Fehler lässt offen, ob die Junction noch auf `node_modules` zeigt.
    return error instanceof Error && 'code' in error && error.code === 'ENOENT' ? { ok: true } : stuck
  }
  if (!stat.isSymbolicLink()) return { ok: true }
  try {
    unlinkSync(link)
  } catch {
    try {
      rmdirSync(link)
    } catch {
      return stuck
    }
  }
  return existsSync(link) ? stuck : { ok: true }
}

/**
 * Die Probe für `id` im Stand `root` (sein HEAD), mit den Programmen aus `tools/node_modules`; `log` bekommt den
 * Verlauf. Die Kopie liegt unter dem temporären Ordner des Systems und ist danach weg, auch nach Strg+C.
 */
export async function probeRemoval({ root, tools, id, log, tmp = tmpdir() }) {
  const plan = removalPlan(root, id)
  if ('reason' in plan) return plan
  const { removed: ids, list } = plan
  const status = await git(root, 'status', '--porcelain')
  if (status.out.trim()) log('Hinweis: Der Arbeitsbaum hat Änderungen; die Probe prüft den letzten Commit.\n')
  await git(root, 'worktree', 'prune')
  const parent = mkdtempSync(join(tmp, `minimap-probe-${id}-`))
  const copy = join(parent, 'kopie')
  // Steht die Junction noch, bleibt die Kopie stehen: `git worktree remove --force` und `rmSync` löschten sonst unter
  // Windows durch sie hindurch das gemeinsame `node_modules`.
  const cleanup = async () => {
    const released = releaseJunction(copy)
    if ('reason' in released) return released
    await git(root, 'worktree', 'remove', '--force', copy)
    await git(root, 'worktree', 'prune')
    rmSync(parent, { recursive: true, force: true })
    return released
  }
  const interrupted = () => void cleanup().finally(() => process.exit(130))
  process.once('SIGINT', interrupted)
  /** @type {{ ok: true } | { reason: 'cleanup-failed', out: string }} */
  let cleaned = { ok: true }
  const result = await attempt()
  return 'reason' in cleaned ? { ...cleaned, removed: ids } : result

  async function attempt() {
    try {
      const added = await git(root, 'worktree', 'add', '--detach', copy, 'HEAD')
      if (added.code !== 0) return { reason: 'worktree-failed', out: added.out }
      if (existsSync(join(root, 'node_modules')))
        symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'), 'junction')
      const removed = removeFrom(copy, ids, list)
      if ('reason' in removed) return removed
      const checked = await runChecks(copy, tools, log)
      return 'reason' in checked
        ? { ...checked, removed: ids, tolerated: removed.tolerated }
        : { ok: true, removed: ids, tolerated: removed.tolerated }
    } finally {
      process.removeListener('SIGINT', interrupted)
      cleaned = await cleanup()
    }
  }
}

const REASON_TEXT = {
  'invalid-list': `Die Liste ${REMOVAL_LIST} passt nicht zum Schema.`,
  'unknown-id': `Keine Kern-Erweiterung mit dieser ID in corePlugins und ${REMOVAL_LIST}.`,
  'list-entry-missing': 'Import oder Eintrag fehlt in einer der drei Listen.',
  'uses-unreadable': '`uses` in den Daten ist kein Array aus Zeichenketten.',
  'worktree-failed': 'Die Wegwerf-Kopie ließ sich nicht anlegen (git worktree add).',
  'check-aborted': 'Eine Prüfung brach ohne Fehlerzeile ab.',
  'cleanup-failed':
    'Die Junction node_modules der Kopie ließ sich nicht lösen; die Kopie bleibt stehen, bitte von Hand lösen (rmdir) und entfernen.'
}

/** Die Zeilen der Ausgabe zum Ergebnis der Probe für `id`; höchstens `perFile` Fehlerzeilen je Datei. */
export function reportLines(id, result, perFile = 3) {
  const lines = []
  const others = (result.removed ?? []).filter((other) => other !== id)
  lines.push(`Probe „Entfernen“: ${id}${others.length ? ` (mit: ${others.join(', ')})` : ''}`)
  const tickets = new Map()
  for (const { followUp } of result.tolerated ?? []) tickets.set(followUp, (tickets.get(followUp) ?? 0) + 1)
  for (const [ticket, count] of tickets) lines.push(`geduldet bis ${ticket}: ${count} Dateien`)
  if ('ok' in result) return [...lines, 'grün: keine fremde Datei bricht']
  if (result.reason !== 'foreign-errors') {
    lines.push(`FEHLER (${result.reason}): ${REASON_TEXT[result.reason]}`)
    if (result.check) lines.push(`Prüfung: ${result.check}`)
    if (result.out) lines.push(result.out.trim())
    return lines
  }
  for (const { check, name, files } of result.byCheck) {
    lines.push(`${check} (${name}): ${files.length} fremde Dateien`)
    for (const { file, lines: errors } of files)
      lines.push(`  ${file}`, ...errors.slice(0, perFile).map((e) => `    ${e}`))
  }
  return lines
}
