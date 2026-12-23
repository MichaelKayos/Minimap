import { undoItem, written } from '../node-files/import-undo'
import { report } from '../../../shared/import-report'
import { join } from 'node:path'
import type { ImportStore } from '../../ports/import-store'
import type { ImportReason, ImportResult, ImportRun, ImportItem } from '../../../shared/outside-import'
import { openJournal, type ImportJournal } from './import-journal'
import { preflight, expired } from '../node-files/import-backup'
import { copyItem } from '../node-files/import-copy'

type Task = { root: string; env: string; run: ImportRun; db: ImportJournal }
type Reply = ImportResult<boolean>
function finish({ db, env, run }: Task, reason?: ImportReason): Reply {
  run.reason = reason
  run.status = reason ? 'interrupted' : run.items.some((i) => i.status === 'failed') ? 'partial' : 'complete'
  db.update(env, run)
  return reason ? { reason } : { value: true }
}

function remaining(item: ImportItem) {
  if (item.conflict === 'blocked') return false
  return item.status === 'pending' || item.status === 'failed' || item.status === 'copying'
}

async function transfer(task: Task, signal: AbortSignal): Promise<Reply> {
  const { root, db, env, run } = task
  const problem = await preflight(root, env, run.items.filter(remaining), db.budget(), signal)
  if (problem) return finish(task, problem)
  // Ein Schreiber hält die Reihenfolge von Eltern und Kindern auch bei Abbruch ein.
  for (const [index, item] of run.items.entries()) {
    if (!remaining(item)) continue
    if (signal.aborted) return finish(task, 'cancelled')
    const record = () => db.item(env, run.id, index, item)
    item.status = 'copying'
    record()
    const reason = await copyItem({ ...task, item, signal, record })
    item.status = reason ? 'failed' : 'copied'
    item.reason = reason
    record()
    if (reason === 'cancelled' || reason === 'space') return finish(task, reason)
  }
  return finish(task)
}

async function recover({ run, db, env }: { run: ImportRun; db?: ImportJournal; env: string }) {
  for (const [index, item] of run.items.entries()) {
    if (item.status !== 'copying') continue
    item.status = (await written(env, item)) ? 'copied' : 'pending'
    db?.item(env, run.id, index, item)
  }
}

async function resumeRun(task: Task, signal: AbortSignal): Promise<Reply> {
  const { db, env, run } = task
  if (run.status === 'undone' || run.status === 'complete') return { reason: 'invalid' }
  run.status = 'running'
  run.reason = undefined
  db.update(env, run)
  await recover(task)
  return transfer(task, signal)
}

async function rollback(task: Task): Promise<Reply> {
  const { db, env, run, root } = task
  await recover(task)
  let problem: ImportReason | undefined
  for (const [index, item] of [...run.items.entries()].reverse()) {
    if (item.status !== 'copied') continue
    item.reason = await undoItem(env, item, root)
    if (!item.reason) item.status = 'undone'
    problem ??= item.reason
    db.item(env, run.id, index, item)
  }
  run.status = problem ? 'partial' : 'undone'
  run.reason = problem
  db.update(env, run)
  return problem ? { reason: problem } : { value: true }
}
export function createImportStore(root: string): ImportStore {
  let opened: ImportJournal | undefined
  let closed = false
  // Alle Umgebungen teilen sich ein Sicherungsbudget. Vom Vorabtest bis zur
  // letzten Bestätigung hält deshalb ein einziger Schreiber die Reservierung.
  let active: { env: string; id: string; run?: ImportRun } | undefined
  const backups = join(root, 'backups')
  async function use<T>(
    action: (db: ImportJournal) => ImportResult<T> | Promise<ImportResult<T>>
  ): Promise<ImportResult<T>> {
    if (closed) return { reason: 'storage' }
    try {
      opened ??= openJournal(root)
      return await action(opened)
    } catch {
      return { reason: 'storage' }
    }
  }

  function edit(change: (db: ImportJournal) => void) {
    return use<boolean>((db) => {
      change(db)
      return { value: true }
    })
  }

  function write(env: string, id: string, action: (db: ImportJournal) => Promise<Reply>) {
    return use<boolean>(async (db) => {
      if (active) return { reason: 'busy' }
      active = { env, id }
      try {
        return await action(db)
      } finally {
        active = undefined
        if (closed) db.close()
      }
    })
  }

  return {
    dispose() {
      if (closed) return
      closed = true
      if (!active) opened?.close()
    },
    progress(env, id) {
      if (!active?.run || active.env !== env || active.id !== id) return null
      return report(active.run.items)
    },
    state: (env) =>
      use(async (db) => {
        const state = db.state(env)
        for (const run of state.runs) {
          for (const item of run.items) {
            if (item.backup && expired(item.backup, Date.now())) delete item.backup
          }
          if (run.status === 'running' && (active?.env !== env || active.id !== run.id)) {
            run.status = 'interrupted'
            await recover({ run, env })
          }
        }
        return { value: state }
      }),
    saveProfile: (env, profile) => edit((db) => db.saveProfile(env, profile)),
    removeProfile: (env, id) => edit((db) => db.removeProfile(env, id)),
    setBudget: (_env, bytes) =>
      active
        ? Promise.resolve({ reason: 'busy' })
        : Number.isSafeInteger(bytes) && bytes >= 0
          ? edit((db) => db.setBudget(bytes))
          : Promise.resolve({ reason: 'invalid' }),
    execute: (env, run, signal) =>
      write(env, run.id, (db) => {
        db.insert(env, run)
        if (active) active.run = run
        return transfer({ db, env, run, root: backups }, signal)
      }),
    resume: (env, id, signal) =>
      write(env, id, (db) => {
        const run = db.get(env, id)
        if (active && run) active.run = run
        return run ? resumeRun({ db, env, run, root: backups }, signal) : Promise.resolve({ reason: 'missing' })
      }),
    undo: (env, id) =>
      write(env, id, (db) => {
        const run = db.get(env, id)
        return run ? rollback({ db, env, run, root: backups }) : Promise.resolve({ reason: 'missing' })
      })
  }
}
