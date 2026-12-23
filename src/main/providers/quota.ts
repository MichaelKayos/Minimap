import * as v from 'valibot'
import { instanceId } from '../../shared/sessions/provider-target'
import type { ProviderQuota, QuotaWindow } from '../../shared/provider-quota'
import type { AccountQuota } from '../ports/account-quota'

type Id = ProviderQuota['instanceId']
type Entry = { at: number; windows: QuotaWindow[] }
const lifetime = 5 * 60000

function fresh(windows: QuotaWindow[]) {
  return windows.filter((w) => !w.resetsAt || w.resetsAt > Date.now())
}

function cached(source: AccountQuota, lifetimeSignal: AbortSignal) {
  let last: Entry | undefined
  let pending: Promise<QuotaWindow[]> | undefined
  async function fetchWindows() {
    const signal = AbortSignal.any([lifetimeSignal, AbortSignal.timeout(15000)])
    try {
      const windows = await Promise.race([
        source.read(signal),
        new Promise<QuotaWindow[]>((resolve) => signal.addEventListener('abort', () => resolve([]), { once: true }))
      ])
      return signal.aborted ? [] : fresh(windows)
    } catch {
      return []
    }
  }
  return (force: boolean) => {
    if (pending) return pending
    if (last) {
      const age = Date.now() - last.at
      const valid = fresh(last.windows)
      if (
        age < 2000 ||
        (!force && age < (last.windows.length ? lifetime : 60000) && valid.length === last.windows.length)
      )
        return Promise.resolve(valid)
    }
    pending = fetchWindows().then((windows) => {
      last = { at: Date.now(), windows }
      pending = undefined
      return windows
    })
    return pending
  }
}

// Pro App teilen sich Fenster laufende Abfragen. Kein Kontoinhalt wird auf die Platte geschrieben.
export function createQuotaService(
  sources: readonly AccountQuota[],
  active: (id: string) => boolean,
  targets: () => Id[],
  chat: (id: Id) => QuotaWindow[]
) {
  const lifetimeController = new AbortController()
  const readers = new Map<Id, ReturnType<typeof cached>>()
  const optional = new Map<Id, Promise<boolean>>()
  for (const source of sources) {
    const id = v.parse(instanceId, source.id)
    readers.set(id, cached(source, lifetimeController.signal))
    if (source.installed)
      optional.set(
        id,
        source.installed().catch(() => false)
      )
  }
  async function ids() {
    const ids = new Set(targets())
    for (const [id, installed] of optional) if (await installed) ids.add(id)
    return [...ids].filter(active)
  }
  async function read(id: Id, force: boolean): Promise<ProviderQuota> {
    const empty: ProviderQuota = { instanceId: id, source: 'unavailable', windows: [] }
    if (lifetimeController.signal.aborted || !active(id)) return empty
    if (!targets().includes(id) && !(await optional.get(id))) return empty
    const account = await readers.get(id)?.(force)
    if (lifetimeController.signal.aborted || !active(id)) return empty
    const recent = chat(id)
    if (account?.length) {
      return { instanceId: id, source: 'account', windows: account }
    }
    return recent.length ? { instanceId: id, source: 'chat', windows: recent } : empty
  }
  async function start() {
    await Promise.all([...readers.keys()].map((id) => read(id, false)))
  }
  return { ids, read, start, dispose: () => lifetimeController.abort() }
}
