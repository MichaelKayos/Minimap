/** Ein laufender Chat auf dem Handy: was der Agent tut, wie es endet, und dass Tipper nur gelten, wo sie gemeint sind. */
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryEntry } from '@src/shared/session'
import { GUARD_MS } from '@src/renderer/src/phone/composables/use-tap-guard'
import { button, click, open, pairedPage, settle } from './phone-page'
import { fakeComputer, holdOrders } from './fake-computer'

const ID = '5b0c7c1e-0a44-4a5e-9f0c-0d6a5a3f1b11'
let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  computer = fakeComputer()
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})
const user = (text: string): HistoryEntry => ({ kind: 'message', role: 'user', text })
const agent = (text: string): HistoryEntry => ({ kind: 'message', role: 'assistant', text })
const command: HistoryEntry = { kind: 'tool', name: 'Befehl', target: 'npm test', subagent: false }

describe('Lauf', () => {
  it('zeigt das letzte Werkzeug mit Ziel und die laufende Zeit, danach die Antwort zum Kopieren', async () => {
    computer.add({ id: ID, status: 'running' }, { status: 'running', runId: 'r', runMs: 61_000 })
    computer.histories.set(ID, [user('Los'), command])
    const page = await pairedPage()
    await open(page)
    expect(page.get('.activity').text()).toContain('npm test')
    expect(page.get('.activity .time').text()).toBe('1:01')
    await settle(2000)
    expect(page.get('.activity .time').text()).toBe('1:03')
    computer.views.set(ID, {
      sequence: 2,
      status: 'free',
      writable: true
    })
    computer.histories.set(ID, [user('Los'), command, agent('Fertig')])
    computer.changed()
    await settle()
    expect(page.find('.activity').exists()).toBe(false)
    expect(page.findAll('[role="status"]').some((item) => item.text() === 'Fertig')).toBe(true)
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    await click(page, 'Antwort kopieren')
    expect(writeText).toHaveBeenCalledWith('Fertig')
    expect(page.get('.copy').text()).toBe('Kopiert')
  })

  it.each([
    [{ kind: 'failed', reason: 'rate-limited' }, 'Auftrag fehlgeschlagen · Limit erreicht'],
    [{ kind: 'interrupted' }, 'Auftrag unterbrochen'],
    [{ kind: 'unknown' }, 'Ausgang unbekannt']
  ] as const)('sagt, wie der Auftrag endete: %o', async (ending, words) => {
    computer.add({ id: ID }, { writable: true, ending })
    computer.histories.set(ID, [user('Los')])
    const page = await pairedPage()
    await open(page)
    expect(page.get('.ending').text()).toBe(words)
  })

  it('zeigt den eigenen Text sofort und stellt ihn zurück ins Feld, wenn er nicht ankam', async () => {
    computer.add({ id: ID }, { writable: true })
    computer.state.refuse = 'busy'
    const answers = holdOrders(computer)
    const page = await pairedPage()
    await open(page)
    await page.get('textarea').setValue('Weiter')
    await click(page, 'Senden')
    expect(page.get('.pending .text').text()).toBe('Weiter')
    expect(page.get('textarea').element.value).toBe('')
    answers.release()
    await settle()
    expect(page.find('.pending').exists()).toBe(false)
    expect(page.get('textarea').element.value).toBe('Weiter')
    await click(page, 'Schließen')
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('unterbricht nicht mit dem zweiten Tipper auf „Senden“, erst danach; beide teilen sich den Platz', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'running' }, { status: 'running', writable: true, runId: 'r' })
    const page = await pairedPage()
    await open(page)
    await click(page, 'Unterbrechen')
    expect(computer.actions()).toEqual([])
    await settle(GUARD_MS)
    page.get('textarea').element.focus()
    await page.get('textarea').setValue('Noch etwas')
    expect(button(page, 'Senden').attributes('disabled')).toBeUndefined()
    expect(() => button(page, 'Unterbrechen')).toThrow()
    await page.get('textarea').setValue('')
    expect(() => button(page, 'Senden')).toThrow()
    await settle(GUARD_MS)
    await click(page, 'Unterbrechen')
    expect(computer.actions()).toMatchObject([{ decision: 'interrupt', runId: 'r' }])
  })

  it('sagt beim Schreiben, dass der Text wartet, wenn der Anbieter im Lauf nichts annimmt', async () => {
    computer.state.control = true
    computer.add({ id: ID, status: 'running' }, { status: 'running', writable: false, runId: 'r' })
    const page = await pairedPage()
    await open(page)
    page.get('textarea').element.focus()
    await page.get('textarea').setValue('Danach')
    expect(page.get('.phone-composer .place').text()).toBe('Entwurf für danach')
    expect(button(page, 'Senden').attributes('disabled')).toBeDefined()
  })

  it('schickt im Lauf trotzdem ab, wenn die Nachricht am Rechner warten kann, und nimmt sie zurück', async () => {
    const run = { status: 'running', writable: false, queues: true, runId: 'r' } as const
    computer.add({ id: ID, status: 'running' }, run)
    const page = await pairedPage()
    await open(page)
    page.get('textarea').element.focus()
    await page.get('textarea').setValue('Danach')
    expect(page.find('.phone-composer .place').exists()).toBe(false)
    const messages = [{ id: 'm', text: 'Danach' }]
    computer.views.set(ID, { sequence: 1, ...run, waiting: { messages } })
    await click(page, 'Senden')
    const waiting = page.get('section[aria-label="Wartende Nachrichten"]')
    expect(waiting.text()).toContain('Danach')
    expect(waiting.text()).toContain('Wartet')
    expect(waiting.text()).not.toContain('Fortsetzen')
    expect(page.get('textarea').element.value).toBe('')
    await page.get('textarea').setValue('Neu')
    computer.views.set(ID, { sequence: 1, ...run })
    await click(page, 'Zurücknehmen')
    expect(computer.actions()).toMatchObject([{ decision: 'withdraw', message: 'm' }])
    expect(page.get('textarea').element.value).toBe('Danach\n\nNeu')
    expect(page.find('section[aria-label="Wartende Nachrichten"]').exists()).toBe(false)
  })

  it('setzt pausierte Nachrichten fort und warnt, wenn offen ist, ob eine ankam', async () => {
    const waiting = { messages: [{ id: 'm', text: 'Danach' }], paused: true, unclear: true } as const
    computer.add({ id: ID }, { writable: true, waiting: { ...waiting, messages: [...waiting.messages] } })
    const page = await pairedPage()
    await open(page)
    const shown = page.get('section[aria-label="Wartende Nachrichten"]')
    expect(shown.text()).toContain('Pausiert')
    expect(shown.get('.bad').text()).toContain('Versand unbestätigt')
    await click(page, 'Fortsetzen')
    expect(computer.actions()).toMatchObject([{ decision: 'go-on' }])
  })

  it('hält den Lauf auch an, während er auf eine Freigabe wartet', async () => {
    computer.state.control = true
    const request = {
      runId: 'r',
      requestId: 'q',
      actionId: 'x',
      kind: 'command' as const,
      subject: 'npm test',
      canApprove: true
    }
    computer.add({ id: ID, status: 'needs-you' }, { status: 'needs-you', runId: 'r', requests: [request] })
    const page = await pairedPage()
    await open(page)
    await settle(GUARD_MS)
    await page.get('select[aria-label="Weitere Möglichkeiten"]').setValue('interrupt')
    await settle()
    expect(computer.actions()).toMatchObject([{ decision: 'interrupt', runId: 'r' }])
  })

  it('fragt nach, bevor ein Chat ohne Freigaben arbeitet, und zeigt es danach im Kopf', async () => {
    computer.state.control = true
    computer.add({ id: ID }, { writable: true, allowsAll: false })
    const page = await pairedPage()
    await open(page)
    await page.get('select[aria-label="Berechtigungen"]').setValue('all')
    expect(computer.actions()).toEqual([])
    await settle(GUARD_MS)
    await click(page, 'Alles erlauben')
    expect(computer.actions()).toMatchObject([{ decision: 'allow-all', on: true }])
    computer.views.get(ID)!.allowsAll = true
    computer.changed()
    await settle(1_000)
    expect(page.get('.view header').text()).toContain('Alles erlauben')
  })
})
