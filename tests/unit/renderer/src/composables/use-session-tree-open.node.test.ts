import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { session } from '@tests/unit/builders'
import type { Session } from '@src/shared/session'
import type { TreeRow } from '@src/renderer/src/sessions/session-tree'
import { useSessionTreeOpen } from '@src/renderer/src/composables/use-session-tree-open'

const lost = session({ id: 'verloren', location: undefined })
const known = session({ id: 'bekannt', location: 'terminal' })
const row = (one: Session): TreeRow<Session> => ({
  node: { kind: 'session', key: `s:${one.id}`, session: one, title: one.id, children: [] },
  depth: 0,
  position: 1,
  siblings: 1
})

function setup(list: Session[]) {
  const sessions = ref(list)
  const tipKey = ref<string>()
  const services = {
    sessions: () => sessions.value,
    attached: vi.fn((_id: string) => false),
    open: vi.fn(),
    openInNewTab: vi.fn(),
    newTabClick: vi.fn((_event: MouseEvent) => false),
    showShell: vi.fn(async () => true),
    closeDrawer: vi.fn(),
    openShellHere: vi.fn(),
    focusKey: ref<string>(),
    focusRow: vi.fn(),
    setOpen: vi.fn(),
    toggle: vi.fn(),
    hideTip: vi.fn(),
    tipKey: () => tipKey.value,
    carry: vi.fn((_renamed: ReadonlyMap<string, string>) => undefined)
  }
  const tree = effectScope().run(() => useSessionTreeOpen(services))!
  return { tree, services, sessions, tipKey }
}

describe('useSessionTreeOpen: Öffnen aus dem Session-Baum (infrastructure/24)', () => {
  it('ohne bekannten Ort zeigt die Zeile den Grund, zählt mit und behält den Fokus; mit Ort geht sie auf', () => {
    const { tree, services, tipKey } = setup([lost, known])
    tree.openSession(lost)
    tree.openSession(lost)
    expect(services.open).not.toHaveBeenCalled()
    expect(tree.failures.value).toBe(2)
    expect(services.focusRow).toHaveBeenCalledWith(`s:${lost.id}`)
    tipKey.value = `s:${lost.id}`
    expect(tree.describedBy(row(lost))).toBe('session-tree-tip session-tree-error')
    tree.openSession(known)
    expect(services.open).toHaveBeenCalledWith(known)
    expect(tree.failedId.value).toBeUndefined()
    expect(services.focusKey.value).toBe(`s:${known.id}`)
  })

  it('ein angehängtes Terminal öffnet auch ohne bekannten Ort', () => {
    const { tree, services } = setup([lost])
    services.attached.mockReturnValue(true)
    tree.openSession(lost)
    expect(services.open).toHaveBeenCalledWith(lost)
  })

  it('der Grund geht, sobald der Ort bekannt ist, und zieht bei einer neuen ID mit um', async () => {
    const { tree, services, sessions } = setup([lost])
    tree.openSession(lost)
    const resumed = session({ id: 'neu', location: undefined, replaces: ['verloren'] })
    sessions.value = [resumed]
    await nextTick()
    expect(services.carry.mock.calls[0]![0].get(`s:${lost.id}`)).toBe(`s:${resumed.id}`)
    expect(tree.failedId.value).toBe(resumed.id)
    sessions.value = [{ ...resumed, location: 'terminal' }]
    await nextTick()
    expect(tree.failedId.value).toBeUndefined()
  })

  it('ein Klick auf den Pfeil einer Session klappt nur; ein Terminal geht in der Detailansicht auf', async () => {
    const { tree, services } = setup([known])
    tree.clicked(row(known), { target: { closest: () => ({}) } } as unknown as MouseEvent)
    expect(services.toggle).toHaveBeenCalled()
    expect(services.open).not.toHaveBeenCalled()
    tree.activate({ ...row(known), node: { kind: 'shell', key: 'sh:1', shell: { id: '1' }, children: [] } } as never)
    await vi.waitFor(() => expect(services.closeDrawer).toHaveBeenCalled())
    expect(services.showShell).toHaveBeenCalledWith('1')
    expect(services.focusKey.value).toBe('sh:1')
  })
})
