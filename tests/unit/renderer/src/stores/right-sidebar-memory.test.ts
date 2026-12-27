/** Die rechte Seitenleiste behält ihre Wahl je Projekt (native-agent-sessions/53, D50). */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reportError } from '@src/renderer/src/errors/report-error'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import { session } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

const storedSession = { kind: 'session', id: sid('a'), reading: false } as const

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(reportError).mockClear()
  fakeApi().app.rightSidebar.mockResolvedValue(null)
  fakeApi().shell.kept.mockResolvedValue([])
})

/** Das Fenster öffnet: Die Anordnung steht, die Sessions der Umgebung sind da. */
async function open(sessions = [session({ id: 'a', location: 'app' })]) {
  const sidebar = useRightSidebarStore()
  sidebar.follow()
  useWorkspaceLibraryStore().ready = true
  useSessionsStore().sessions = sessions
  await flushPromises()
  return sidebar
}

describe('Rechte Seitenleiste je Projekt (D50)', () => {
  it('stellt die gemerkte Session beim Öffnen wieder her und schreibt dabei nichts', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue(storedSession)
    const sidebar = await open()
    expect(sidebar.sessionId).toBe('a')
    expect(sidebar.terminalId).toBe('a')
    expect(fakeApi().app.setRightSidebar).not.toHaveBeenCalled()
  })

  it('stellt einen nativen Chat als Leseansicht wieder her, ohne ein Terminal zu öffnen', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue({ kind: 'session', id: sid('chat'), reading: true })
    const sidebar = await open([session({ id: 'chat', kind: 'native', providerId: 'codex', location: 'app' })])
    expect(sidebar.sessionId).toBe('chat')
    expect(sidebar.terminalId).toBeUndefined()
    expect(fakeApi().terminal.showElsewhere).not.toHaveBeenCalled()
  })

  it('holt eine Session, die ein anderes Fenster offen hat, nicht hierher und springt nicht dorthin', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue(storedSession)
    fakeApi().terminal.showElsewhere.mockResolvedValue({ permit: 1 })
    const sidebar = await open()
    expect(fakeApi().terminal.showElsewhere).toHaveBeenCalledWith('a')
    expect(fakeApi().terminal.focusElsewhere).not.toHaveBeenCalled()
    expect(sidebar.sessionId).toBeUndefined()
    expect(sidebar.terminalId).toBeUndefined()
  })

  it('wartet auf die gemerkte Anordnung, bevor es etwas zeigt', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue(storedSession)
    const sidebar = useRightSidebarStore()
    sidebar.follow()
    useSessionsStore().sessions = [session({ id: 'a', location: 'app' })]
    await flushPromises()
    expect(sidebar.sessionId).toBeUndefined()
    useWorkspaceLibraryStore().ready = true
    await flushPromises()
    expect(sidebar.sessionId).toBe('a')
  })

  it('stellt eine Shell wieder her, die das Fenster nach dem Neuladen noch hat', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue({ kind: 'shell', shell: '2' })
    fakeApi().shell.kept.mockResolvedValue([
      { shellId: '2', terminalId: tid(2), shell: 'zsh', folder: '/u', ended: false }
    ])
    const sidebar = await open([])
    expect(sidebar.shellId).toBe('2')
  })

  it('zeigt nichts und vergisst die Wahl, wenn die Session nicht zu diesem Projekt gehört oder verschwunden ist', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue(storedSession)
    const sidebar = await open([session({ id: 'b', location: 'app' })])
    expect(sidebar.sessionId).toBeUndefined()
    expect(sidebar.terminalId).toBeUndefined()
    expect(fakeApi().app.setRightSidebar).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('zeigt nichts für eine Shell, die es nach einem Neustart nicht mehr gibt', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue({ kind: 'shell', shell: '5' })
    const sidebar = await open([])
    expect(sidebar.shellId).toBeUndefined()
    expect(fakeApi().app.setRightSidebar).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('behält die Wahl in der Datei, wenn unklar ist, welche Shells das Fenster noch hat', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue({ kind: 'shell', shell: '5' })
    fakeApi().shell.kept.mockRejectedValue(new Error('keine Antwort'))
    const sidebar = await open([])
    expect(sidebar.shellId).toBeUndefined()
    expect(fakeApi().app.setRightSidebar).not.toHaveBeenCalled()
  })

  it('merkt jede neue Wahl und das Leeren für dieses Projekt', async () => {
    const sidebar = await open()
    const id = useShellsStore().create()
    sidebar.showShell(id)
    await flushPromises()
    expect(fakeApi().app.setRightSidebar).toHaveBeenLastCalledWith({ kind: 'shell', shell: id })
    sidebar.clear()
    await flushPromises()
    expect(fakeApi().app.setRightSidebar).toHaveBeenLastCalledWith(null)
    expect(fakeApi().app.setRightSidebar).toHaveBeenCalledTimes(2)
  })

  it('lässt eine Wahl während des Ladens vorgehen und merkt sie danach', async () => {
    fakeApi().app.rightSidebar.mockResolvedValue(storedSession)
    const sidebar = useRightSidebarStore()
    sidebar.follow()
    const id = useShellsStore().create()
    sidebar.showShell(id)
    useWorkspaceLibraryStore().ready = true
    useSessionsStore().sessions = [session({ id: 'a', location: 'app' })]
    await flushPromises()
    expect(sidebar.shellId).toBe(id)
    expect(sidebar.sessionId).toBeUndefined()
    expect(fakeApi().app.setRightSidebar).toHaveBeenCalledExactlyOnceWith({ kind: 'shell', shell: id })
  })

  it('zeigt nichts, wenn das Lesen scheitert, und merkt erst die nächste Wahl', async () => {
    fakeApi().app.rightSidebar.mockRejectedValue(new Error('keine Antwort'))
    const sidebar = await open()
    expect(sidebar.sessionId).toBeUndefined()
    expect(reportError).toHaveBeenCalledOnce()
    expect(fakeApi().app.setRightSidebar).not.toHaveBeenCalled()
    sidebar.showShell(useShellsStore().create())
    await flushPromises()
    expect(fakeApi().app.setRightSidebar).toHaveBeenCalledOnce()
  })
})
