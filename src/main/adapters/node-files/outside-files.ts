import { posix } from 'node:path'
import type { ImportDecision, ImportItem, ImportResult } from '../../../shared/outside-import'
import type { OutsideFiles } from '../../ports/outside-files'
import { inspectSource, inspectTarget } from './outside-paths'
import { scan, targetKey } from './outside-scan'

type Reservations = {
  names: Set<string>
  folders: Set<string>
  entries: Map<string, ImportItem>
}

async function renameTarget(env: string, item: ImportItem, names: Set<string>): Promise<ImportResult<ImportItem>> {
  const { dir, name, ext } = posix.parse(item.target)
  for (let number = 2; ; number++) {
    const target = posix.join(dir, name + ' (' + number + ')' + ext)
    if (names.has(targetKey(target))) continue
    const check = await inspectTarget(env, target)
    if ('reason' in check) return check
    if (!check.value.stamp)
      return { value: { ...item, target, targetStamp: '', targetDigest: undefined, git: 'unknown' } }
  }
}

async function validate(env: string, item: ImportItem, decision: ImportDecision) {
  if (item.status !== 'pending' || item.conflict === 'blocked') return 'conflict'
  if ((item.sensitive || (item.conflict === 'local' && decision.choice === 'overwrite')) && !decision.confirmed)
    return 'denied'
  const dest = await inspectTarget(env, item.target)
  if ('reason' in dest) return dest.reason
  if (dest.value.stamp !== item.targetStamp) return 'changed'
  if (dest.value.stamp && (dest.value.directory || item.directory)) return 'conflict'
  const src = await inspectSource(env, item.source)
  if ('reason' in src) return src.reason
  if (src.value.stamp !== item.sourceStamp || src.value.directory !== item.directory) return 'changed'
  return undefined
}

function reserve(state: Reservations, item: ImportItem) {
  const key = targetKey(item.target)
  const parents = key.split('/')
  parents.pop()
  let prefix = ''
  for (const parent of parents) {
    prefix = prefix ? prefix + '/' + parent : parent
    const owner = state.entries.get(prefix)
    if (owner && !owner.directory) return false
    state.folders.add(prefix)
  }
  if (!item.directory && state.folders.has(key)) return false
  state.names.add(key)
  state.entries.set(key, item)
  return true
}

async function select(
  env: string,
  item: ImportItem,
  decision: ImportDecision,
  state: Reservations
): Promise<ImportResult<ImportItem>> {
  const reason = await validate(env, item, decision)
  if (reason) return { reason }
  const previous = state.entries.get(targetKey(item.target))
  if (previous && previous.directory !== item.directory) return { reason: 'conflict' }
  if (previous?.directory) return { value: { ...item, status: 'skipped' } }
  if (previous || item.targetStamp || item.conflict === 'local') {
    if (decision.choice === 'ask') return { reason: 'conflict' }
    if (decision.choice === 'both') return renameTarget(env, item, state.names)
    if (previous) previous.status = 'skipped'
  }
  return { value: { ...item } }
}

function choices(items: ImportItem[], decisions: ImportDecision[]) {
  const selected = new Map<number, ImportDecision>()
  for (const decision of decisions) {
    const { index } = decision
    if (!Number.isInteger(index) || !items[index] || selected.has(index)) return
    selected.set(index, decision)
  }
  return selected
}

const plan: OutsideFiles['plan'] = async (env, items, decisions) => {
  const selected = choices(items, decisions)
  if (!selected) return { reason: 'invalid' }
  const state: Reservations = {
    names: new Set(items.map((item) => targetKey(item.target))),
    folders: new Set(),
    entries: new Map()
  }
  const result: ImportItem[] = []
  for (const [index, item] of items.entries()) {
    const decision = selected.get(index)
    if (!decision || decision.choice === 'skip') {
      result.push(item.status === 'pending' ? { ...item, status: 'skipped' } : item)
      continue
    }
    const entry = await select(env, item, decision, state)
    if ('reason' in entry) return entry
    if (entry.value.status === 'pending' && !reserve(state, entry.value)) return { reason: 'conflict' }
    result.push(entry.value)
  }
  return { value: result }
}

export function outsideFiles(): OutsideFiles {
  return { scan, plan }
}
