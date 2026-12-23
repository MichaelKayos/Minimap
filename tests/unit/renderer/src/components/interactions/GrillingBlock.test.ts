// Ticket 15: Die Fragerunde im App-Rahmen. Lokale Schritte gehen nur als `select` an den Hauptprozess, die
// Vorschau im Fuß zeigt nur aktive, bestätigte Antworten, die Rückfrage nennt Empfänger und Umfang, und die
// Sammelwahl warnt vor dem Überschreiben. Der Hauptprozess ist hier die reine Fachlogik aus `grilling-round.ts`.
import { flushPromises } from '@vue/test-utils'
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { applyGrillingOp, EMPTY_ROUND, type GrillingDraft } from '@src/shared/interactions/quick/grilling-round'
import { grillingFrameSchema } from '@src/shared/interactions/quick/grilling-steps'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const grilling = v.parse(grillingFrameSchema, quick.example.content)
const base: FrameItem = {
  interactionId: 'i15',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  block: 'grilling',
  title: 'Release planen',
  question: { id: 'answers', text: 'Release planen', options: [] },
  grilling
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame() {
  const api = createFakeApi()
  let round: GrillingDraft = EMPTY_ROUND
  const current = (): FrameItem => ({ ...base, round, shownHere: true })
  api.answer(interactions.open, () => ({ local: true }))
  api.answer(interactions.select, (input) => {
    if ('grilling' in input) round = applyGrillingOp(grilling, round, input.grilling) ?? round
    return current()
  })
  api.answer(interactions.research, () => current())
  api.answer(interactions.send, () => ({ ...current(), state: 'answered' }))
  const mounted = mountWithApp(InteractionFrame, { props: { item: base }, attach: true, api })
  const sync = async () => {
    await flushPromises()
    await mounted.wrapper.setProps({ item: current() })
  }
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await sync()
  }
  const choose = async (stepId: string, optionId: string) => {
    await mounted.wrapper.get(`[data-test="grilling-step-${stepId}"] input[value="${optionId}"]`).setValue(true)
    await sync()
  }
  return { ...mounted, sync, click, choose }
}

const text = (mounted: ReturnType<typeof mountFrame>, test: string) =>
  mounted.wrapper.get(`[data-test="${test}"]`).text()

describe('Baustein grilling im App-Rahmen', () => {
  it('zeigt die erste Frage mit Empfehlung, ohne Vorauswahl, Prozent oder Versand', async () => {
    const mounted = mountFrame()
    await flushPromises()
    expect(mounted.wrapper.find('[data-test="grilling-step-audience"]').exists()).toBe(true)
    expect(mounted.wrapper.findAll('input:checked')).toHaveLength(0)
    expect(mounted.wrapper.text()).toContain('Empfohlen')
    expect(text(mounted, 'grilling-progress')).toBe('Fragerunde · 0 bestätigt')
    expect(mounted.wrapper.text()).not.toContain('%')
    expect(mounted.wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
  })

  it('Weiter ohne Antwort nennt das als Wort und ändert nichts', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.click('grilling-next')
    expect(text(mounted, 'grilling-missing')).toBe('Antwort fehlt')
    expect(mounted.api.interactions.select).not.toHaveBeenCalled()
  })

  it('führt lokal durch Pilotteam, Überspringen und Pilotdauer, ohne zu senden', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.choose('audience', 'pilot')
    expect(mounted.api.interactions.select).toHaveBeenCalledWith({
      interactionId: 'i15',
      version: 1,
      grilling: { op: 'choose', stepId: 'audience', optionId: 'pilot' }
    })
    await mounted.click('grilling-next')
    expect(text(mounted, 'grilling-unit-audience')).toContain('Bestätigt')
    await mounted.click('grilling-skip')
    await mounted.choose('duration', 'week')
    await mounted.click('grilling-next')
    expect(mounted.wrapper.get('[data-test="grilling-open"]').text()).toContain('Übersprungen')
    expect(mounted.wrapper.get('[data-test="grilling-confirmed"]').text()).toContain('Eine Woche')
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
    expect(mounted.wrapper.get('[data-test="send"]').attributes('disabled')).toBeDefined()
  })

  it('Pilotteam → Alle Nutzer nimmt die Pilotdauer mit Kommentar aus Vorschau und Versand', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.choose('audience', 'pilot')
    await mounted.click('grilling-next')
    await mounted.choose('feedback', 'inbox')
    await mounted.click('grilling-next')
    await mounted.choose('duration', 'week')
    await mounted.click('grilling-comment')
    await mounted.wrapper.get('[data-test="grilling-comment-field"]').setValue('Bei Bedarf verlängern')
    await mounted.click('grilling-comment-apply')
    await mounted.click('grilling-next')
    expect(text(mounted, 'draft')).toContain('Bei Bedarf verlängern')
    await mounted.click('grilling-show-audience')
    await mounted.choose('audience', 'all')
    await mounted.click('grilling-next')
    await mounted.choose('start', 'monday')
    await mounted.click('grilling-next')
    expect(text(mounted, 'draft')).toBe('Zielgruppe: Alle Nutzer · Rückmeldungen: Agent Inbox · Starttag: Montag')
    await mounted.click('send')
    expect(mounted.api.interactions.send).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'send',
        answers: [
          { stepId: 'audience', optionId: 'all' },
          { stepId: 'feedback', optionId: 'inbox' },
          { stepId: 'start', optionId: 'monday' }
        ]
      })
    )
  })

  it('die Rückfrage nennt Empfänger und Umfang und sendet nur die Schritt-ID', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.click('grilling-research')
    const confirm = text(mounted, 'grilling-research-confirm')
    expect(confirm).toContain('An Claude')
    expect(confirm).toContain('Umfang: nur diese Frage')
    expect(mounted.api.interactions.research).not.toHaveBeenCalled()
    await mounted.click('grilling-research-send')
    expect(mounted.api.interactions.research).toHaveBeenCalledWith(
      expect.objectContaining({ interactionId: 'i15', version: 1, stepId: 'audience' })
    )
    expect(mounted.wrapper.text()).toContain('Rückfrage gesendet')
  })

  // Kriterium 4: Pausieren („Später“), Überspringen, Rückfrage und Ablehnen haben verschiedene Ergebnisse.
  it('Später behält den Entwurf ohne Anfrage; Überspringen, Rückfrage und Ablehnen sind eigene Ergebnisse', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.choose('audience', 'pilot')
    const button = (label: string) => mounted.wrapper.findAll('button').find((each) => each.text() === label)!
    await button('Später').trigger('click')
    await flushPromises()
    expect(mounted.wrapper.emitted('later')).toHaveLength(1)
    expect(mounted.api.interactions.select).toHaveBeenCalledTimes(1)
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
    expect(mounted.api.interactions.research).not.toHaveBeenCalled()
    // Wieder geöffnet zeigt die Frage den pausierten Entwurf, ohne dass etwas gesendet wurde.
    const paused = mounted.wrapper.props('item') as FrameItem
    const again = mountWithApp(InteractionFrame, { props: { item: paused }, attach: true, api: mounted.api })
    await flushPromises()
    const pilot = again.wrapper.get<HTMLInputElement>('[data-test="grilling-step-audience"] input[value="pilot"]')
    expect(pilot.element.checked).toBe(true)
    expect(again.wrapper.text()).not.toContain('Übersprungen')
    again.wrapper.unmount()

    await mounted.click('grilling-skip')
    expect(mounted.api.interactions.select).toHaveBeenLastCalledWith(
      expect.objectContaining({ grilling: { op: 'skip', stepId: 'audience' } })
    )
    // Überspringen geht zur nächsten Frage; die Rückfrage betrifft nur diese.
    await mounted.click('grilling-research')
    await mounted.click('grilling-research-send')
    expect(mounted.api.interactions.research).toHaveBeenCalledWith(expect.objectContaining({ stepId: 'feedback' }))
    expect(mounted.api.interactions.send).not.toHaveBeenCalled()
    await button('Ablehnen').trigger('click')
    await flushPromises()
    expect(mounted.api.interactions.send).toHaveBeenCalledTimes(1)
    expect(mounted.api.interactions.send).toHaveBeenCalledWith(expect.objectContaining({ action: 'decline' }))
    expect(mounted.wrapper.emitted('later')).toHaveLength(1)
  })

  it('die Sammelwahl warnt vor dem Ersetzen einer abweichenden Antwort', async () => {
    const mounted = mountFrame()
    await flushPromises()
    await mounted.choose('audience', 'all')
    await mounted.click('grilling-overview')
    await mounted.click('grilling-recommended')
    expect(text(mounted, 'grilling-replaces')).toBe('1 Antwort wird ersetzt')
    expect(mounted.api.interactions.select).not.toHaveBeenCalledWith(
      expect.objectContaining({ grilling: { op: 'recommended' } })
    )
    await mounted.click('grilling-replace')
    expect(mounted.api.interactions.select).toHaveBeenCalledWith(
      expect.objectContaining({ grilling: { op: 'recommended' } })
    )
    expect(mounted.wrapper.get('[data-test="grilling-confirmed"]').text()).toContain('Pilotteam')
  })
})
