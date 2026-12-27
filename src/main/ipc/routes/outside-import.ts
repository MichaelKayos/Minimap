import type * as v from 'valibot'
import { outsideImport } from '../../../shared/contract/outside-import'
import { messages } from '../../../shared/i18n/current'
import type { ImportResult } from '../../../shared/outside-import'
import type { Imports } from '../../outside-file-sync'
import type { ScopeOf } from '../../page/connection-scope'
import type { DialogHost } from '../../ports/host-dialog'
import type { WindowConnection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

type ImportDialog = Pick<DialogHost, 'chooseImport' | 'message'>

type Select = v.InferOutput<typeof outsideImport.select.input>
type Control = v.InferOutput<typeof outsideImport.control.input>
const unavailable = { reason: 'storage' } as const
const cancelled = { reason: 'cancelled' } as const

async function confirm(dialog: ImportDialog, page: WindowConnection, paths: string[]) {
  if (!paths.length) return false
  const m = messages().outsideImport
  return (
    (await dialog.message(page, {
      kind: 'question',
      message: m.confirmTitle,
      detail: m.confirmPaths(paths.join('\n')),
      buttons: [m.cancel, m.allow],
      cancelId: 0,
      defaultId: 0
    })) === 1
  )
}

export function routeImports(
  router: AppRouter,
  imports: Imports | undefined,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  dialog: ImportDialog
) {
  const root = environmentPathIn(registry)
  const session = (page: WindowConnection) => imports?.session(scopeOf(page), root(page))
  async function previous(page: WindowConnection, id: string): Promise<ImportResult<string[]>> {
    if (!imports) return unavailable
    const loaded = await imports.state(root(page))
    if ('reason' in loaded) return loaded
    const run = loaded.value.runs.find((r) => r.id === id)
    return run ? { value: run.sources } : { reason: 'missing' }
  }
  async function select({ kind, paths, id }: Select, page: WindowConnection) {
    const current = session(page)
    if (!current) return unavailable
    let sources = paths
    if (kind === 'files' || kind === 'folders') {
      sources = (await dialog.chooseImport?.(page, kind === 'folders')) ?? []
    } else {
      if (kind === 'repeat') {
        const prior = await previous(page, id)
        if ('reason' in prior) return prior
        sources = prior.value
      }
      if (!(await confirm(dialog, page, sources))) return cancelled
    }
    if (!sources.length || current !== session(page)) return cancelled
    return { value: current.grant(sources, kind === 'repeat' ? id : undefined) }
  }
  async function control({ id, action }: Control, page: WindowConnection) {
    if (!imports) return unavailable
    const env = root(page)
    switch (action) {
      case 'discard':
        return imports.session(scopeOf(page), env).discard(id)
      case 'cancel':
        return imports.cancel(env, id)
      case 'removeProfile':
        return imports.removeProfile(env, id)
      case 'undo':
        return imports.undo(env, id)
      case 'resume': {
        const before = session(page)
        const prior = await previous(page, id)
        if ('reason' in prior) return prior
        if (!(await confirm(dialog, page, prior.value)) || before !== session(page)) return cancelled
        return imports.resume(env, id)
      }
    }
  }
  return router.area(outsideImport, {
    select,
    control,
    progress: ({ id }, page) => imports?.progress(root(page), id) ?? null,
    state: (_, page) => imports?.state(root(page)) ?? unavailable,
    scan: (input, page) => session(page)?.scan(input) ?? unavailable,
    page: (input, page) => session(page)?.page(input) ?? unavailable,
    start: (input, page) => session(page)?.start(input) ?? unavailable,
    saveProfile: (profile, page) => imports?.saveProfile(root(page), profile) ?? unavailable,
    budget: ({ bytes }, page) => imports?.setBudget(root(page), bytes) ?? unavailable
  })
}
