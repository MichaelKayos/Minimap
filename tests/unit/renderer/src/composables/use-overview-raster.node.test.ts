import { describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import { session } from '@tests/unit/builders'
import type { Session } from '@src/shared/session'
import { useOverviewRaster } from '@src/renderer/src/composables/use-overview-raster'
import {
  matchesSession,
  matchesShell,
  type Grouping,
  type Selection
} from '@src/renderer/src/sessions/session-identity'
import type { ShellEntry } from '@src/renderer/src/stores/shells'

const shell = (id: string, folder: string): ShellEntry => ({ id, state: 'open', connected: true, folder })

const shells = [shell('t1', '/umgebung/wt'), shell('t2', '/umgebung')]

function setup(inRaster: Session[], shellsShown: ShellEntry[] = shells) {
  const worktree = ref<{ path: string | null }>()
  const table = ref(false)
  const selection = ref<Selection>({})
  const filters = reactive({
    group: 'default' as Grouping,
    selection,
    active: false,
    acceptsIdentity: (one: Parameters<typeof matchesSession>[0]) =>
      matchesSession(one, { ...selection.value, status: [] }),
    acceptsShell: (one: Parameters<typeof matchesShell>[0]) => matchesShell(one, selection.value)
  })
  const raster = useOverviewRaster({
    inRaster: () => inRaster,
    sessions: () => inRaster,
    ended: () => [],
    failed: () => false,
    newSession: () => undefined,
    builds: () => new Map(),
    shells: () => shellsShown,
    worktree: () => worktree.value,
    roots: () => ['/umgebung/wt'],
    platform: 'posix',
    table: () => table.value,
    filters
  })
  return { raster, worktree, table, filters }
}

describe('useOverviewRaster: Verdrahtung der Stores (infrastructure/24, infrastructure/27)', () => {
  const sessions = [
    session({ id: 'a', status: 'running' }),
    session({ id: 'b', status: 'needs-you', worktree: '/umgebung/wt' })
  ]

  it('folgt Statusfilter, Worktree und Tabelle; die Regeln selbst prüft overview-raster.node.test.ts', () => {
    const { raster, worktree, table, filters } = setup(sessions)
    expect(raster.tiles.value).toHaveLength(2)
    filters.selection.status = ['running']
    expect(raster.visibleTiles.value.map(({ session }) => session.id)).toEqual([sessions[0]!.id])
    expect(raster.showAttention.value).toBe(false)
    filters.selection.status = []
    table.value = true
    expect(raster.tableMode.value).toBe(true)
    worktree.value = { path: '/umgebung/wt' }
    expect(raster.tableMode.value).toBe(false)
    expect(raster.visibleTiles.value.map(({ session }) => session.id)).toEqual([sessions[1]!.id])
    expect([...raster.visibleShellIds.value]).toEqual(['t1'])
    expect(raster.showFilterRow.value).toBe(false)
    expect(raster.onlyCard.value).toBe(false)
  })
})
