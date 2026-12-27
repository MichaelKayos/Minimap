import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { ClaudeStatus } from '@src/shared/claude-check'
import { de } from '@src/shared/i18n/de'
import { liveText } from '@src/renderer/src/composables/use-announcer'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { sid } from '@tests/fakes/session-id'
import { mcpEndpoint } from '@src/shared/contract/mcp-endpoint'
import type { WindowNotice } from '@src/shared/contract/app'
import { onWindowNotice } from '@src/renderer/src/frame/window-notices'

const failed: ClaudeStatus = {
  state: 'failed',
  missing: 'Claude Code fehlt.',
  fix: { kind: 'install', command: 'x' },
  details: ''
}

beforeEach(() => {
  setActivePinia(createPinia())
  setLanguage('de')
  liveText.value = ''
})

describe('Was nach dem Start im Hintergrund läuft (app-rahmen/32)', () => {
  it('ohne Antwort des Hauptprozesses sperrt nichts', () => {
    const startup = useStartupStore()
    expect(startup.requireClaude()).toBe(true)
    expect(startup.running).toEqual([])
  })

  it('während der Prüfung bleibt der Dialog verfügbar, der Terminal-Start wartet auf Claude Code', async () => {
    const api = fakeApi()
    api.app.claudeStatus.mockResolvedValue({ state: 'checking' })
    const startup = useStartupStore()
    startup.follow()
    await flushPromises()
    expect(startup.running).toEqual(['claude'])
    expect(startup.claudePending).toBe(true)
    expect(startup.requireClaude()).toBe(false)
    expect(liveText.value).toBe(de.environment.background.claudePending)
    expect(startup.troubleshooting).toBe(false)

    const terminals = useTerminalsStore()

    const dialogs = useDialogsStore()

    const newSessions = useNewSessionStore()
    await newSessions.startNewSession()
    await terminals.resume(sid('s1'))
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(api.sessions.resume).not.toHaveBeenCalled()
    expect(dialogs.open?.kind).not.toBe('new-session')
    newSessions.openDialog()
    expect(dialogs.open?.kind).toBe('new-session')
    expect(startup.troubleshooting).toBe(false)

    api.emit('app.claudeStatusChanged', { state: 'ok' })
    expect(startup.claudePending).toBe(false)
    expect(startup.requireClaude()).toBe(true)
  })

  it('nach dem Scheitern öffnet, was Claude braucht, die Fehlerbehebung; einmal angesagt', async () => {
    const api = fakeApi()
    api.app.claudeStatus.mockResolvedValue(failed)
    const startup = useStartupStore()
    startup.follow()
    startup.follow()
    await flushPromises()
    expect(api.app.onClaudeStatusChanged).toHaveBeenCalledOnce()
    expect(liveText.value).toBe(de.environment.background.claudeFailed)
    expect(startup.requireClaude()).toBe(false)
    expect(startup.troubleshooting).toBe(true)

    // Erneut geprüft, wie der Hauptprozess es meldet: „prüft“, dann wieder gescheitert.
    // Das Problem bleibt dazwischen, gesperrt bleibt es auch; angesagt wird nichts neu.
    liveText.value = ''
    api.emit('app.claudeStatusChanged', { state: 'checking' })
    expect(startup.problem).toEqual({
      missing: 'Claude Code fehlt.',
      fix: { kind: 'install', command: 'x' },
      details: ''
    })
    expect(startup.claudeUnavailable).toBe(true)
    expect(startup.running).toEqual(['claude'])
    expect(startup.troubleshooting).toBe(true)
    api.emit('app.claudeStatusChanged', failed)
    expect(liveText.value).toBe('')
    expect(startup.running).toEqual([])

    // Und dann gelungen.
    api.emit('app.claudeStatusChanged', { state: 'checking' })
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    expect(startup.problem).toBeUndefined()
    expect(startup.troubleshooting).toBe(false)
    expect(liveText.value).toBe(de.environment.background.claudeReady)
    expect(startup.requireClaude()).toBe(true)
  })

  it('nennt den Grund für die Sperre des Terminal-Starts, erst „wird geprüft“, auch ohne Antwort, dann „nicht verfügbar“', async () => {
    const api = fakeApi()
    api.app.claudeStatus.mockReturnValue(new Promise<ClaudeStatus>(() => undefined))
    const startup = useStartupStore()
    expect(startup.sessionBlock).toBeUndefined()
    startup.follow()
    expect(startup.sessionBlock).toBe('claudePending')
    expect(startup.sessionBlockText).toBe(de.environment.background.claudePending)
    api.emit('app.claudeStatusChanged', failed)
    expect(startup.sessionBlock).toBe('claudeUnavailable')
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    expect(startup.sessionBlock).toBeUndefined()
  })

  it('zählt angemeldete Ladevorgänge, bis sie fertig sind, auch gescheiterte', async () => {
    const startup = useStartupStore()
    let finish!: () => void
    void startup.track('overviews', new Promise<void>((resolve) => (finish = resolve)))
    void startup.track('overviews', Promise.reject(new Error('weg'))).catch(() => undefined)
    expect(startup.running).toEqual(['overviews'])
    await flushPromises()
    expect(startup.running).toEqual(['overviews'])
    finish()
    await flushPromises()
    expect(startup.running).toEqual([])
  })

  it('ohne Claude Code öffnet der Agenten-Start den Dialog und der Terminal-Start die Fehlerbehebung', async () => {
    const api = fakeApi()
    api.app.claudeStatus.mockResolvedValue(failed)
    const startup = useStartupStore()
    startup.follow()
    await flushPromises()
    const terminals = useTerminalsStore()
    const newSessions = useNewSessionStore()
    const dialogs = useDialogsStore()

    await newSessions.startNewSession()
    await terminals.resume(sid('s1'))
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(api.sessions.resume).not.toHaveBeenCalled()
    expect(dialogs.open?.kind).not.toBe('new-session')
    expect(startup.troubleshooting).toBe(true)

    startup.closeTroubleshooting()
    useSettingsStore().set('preferredSessionKind', 'native')
    await newSessions.startNewSession()
    expect(dialogs.open?.kind).toBe('new-session')
    expect(startup.troubleshooting).toBe(false)
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('blockiert nicht, wenn Claude fehlt aber ein anderer Anbieter (Gemini) bereit ist', async () => {
    const api = fakeApi()
    api.app.claudeStatus.mockResolvedValue(failed)
    api.app.providersStatus.mockResolvedValue({
      state: 'ok',
      providers: [
        { id: 'claude', state: 'unavailable', detail: 'Claude Code fehlt.' },
        { id: 'gemini', state: 'ready' }
      ],
      anyReady: true
    })
    const startup = useStartupStore()
    startup.follow()
    await flushPromises()

    expect(startup.anyProviderReady).toBe(true)
    expect(startup.providerState('claude')).toBe('unavailable')
    expect(startup.providerState('gemini')).toBe('ready')
    expect(startup.sessionBlock).toBeUndefined()
    expect(startup.requireClaude()).toBe(true)
    expect(startup.troubleshooting).toBe(false)
  })
})

describe('Hinweis des MCP-Endpunkts beim Start (mcp-server/03, Q20)', () => {
  it('zeigt „Port belegt“ einmal als ruhigen Hinweis, wenn der Hauptprozess ihn meldet', async () => {
    const api = fakeApi()
    api.answer(mcpEndpoint.startupHint, () => ({ port: 47615 }))
    const shown: WindowNotice[] = []
    const stop = onWindowNotice((notice) => shown.push(notice))
    useStartupStore().follow()
    await flushPromises()
    stop()
    expect(shown).toEqual([
      {
        message: de.mcpServer.startupPortInUse(47615),
        detail: de.mcpServer.startupPortInUseDetail,
        calm: true
      }
    ])
  })

  it('zeigt nichts, wenn es keinen Hinweis gibt', async () => {
    const api = fakeApi()
    api.answer(mcpEndpoint.startupHint, () => null)
    const shown: WindowNotice[] = []
    const stop = onWindowNotice((notice) => shown.push(notice))
    useStartupStore().follow()
    await flushPromises()
    stop()
    expect(shown).toEqual([])
  })
})
