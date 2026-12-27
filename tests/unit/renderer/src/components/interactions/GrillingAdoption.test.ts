// Ticket 16: Nach dem Senden zeigt die Fragerunde ihre Zusammenfassung und die Übernahme in die Spezifikation.
// „Übernahme prüfen“ zeigt den Diff, „Abbrechen“ schreibt nichts, eine geänderte Datei steht als Wort da und die
// Vorschau zeigt den neuen Stand, erst „Übernehmen“ schreibt.
import { flushPromises } from '@vue/test-utils'
import quick from '@fixtures/agent-driven-interactions/quick/grilling.json'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GrillingBlock from '@src/renderer/src/components/interactions/GrillingBlock.vue'
import { entryPath } from '@src/shared/brands'
import { interactions } from '@src/shared/contract/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { grillingFrameSchema } from '@src/shared/interactions/quick/grilling-steps'
import { lineDiff } from '@src/shared/util/line-diff'
import { useInteractionLinksStore } from '@src/renderer/src/stores/interaction-links'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const grilling = v.parse(grillingFrameSchema, { ...quick.example.content, document: { path: 'docs/spec.md' } })
const item: FrameItem = {
  interactionId: 'i16',
  version: 1,
  sessionId: sid('s1'),
  state: 'answered',
  block: 'grilling',
  question: { id: 'answers', options: [] },
  grilling,
  sent: {
    kind: 'answer',
    values: { audience: 'pilot', feedback: 'Beides, je nach Schwere', duration: 'two' },
    delivery: 'stored'
  }
}

const preview = (version: string, before: string) => ({
  kind: 'spec' as const,
  path: 'docs/spec.md',
  version: 1,
  fileVersion: version,
  diff: lineDiff(before, `${before}\n## Release planen\n`),
  adopted: false
})

afterEach(() => vi.restoreAllMocks())

function mountBlock(shown: FrameItem = item) {
  const api = createFakeApi()
  const previews = [preview('v1', '# Spezifikation'), preview('v2', '# Spezifikation geändert')]
  api.answer(interactions.adoptionPreview, () => previews.shift() ?? { ...preview('v3', ''), adopted: true })
  const results: ({ written: boolean } | { reason: 'conflict'; path: string })[] = [
    { reason: 'conflict', path: '/fileVersion' },
    { written: true }
  ]
  api.answer(interactions.adopt, () => results.shift() ?? { written: false })
  const mounted = mountWithApp(GrillingBlock, { props: { item: shown }, api })
  const click = async (test: string) => {
    await mounted.wrapper.get(`[data-test="${test}"]`).trigger('click')
    await flushPromises()
  }
  return { ...mounted, api, click }
}

describe('Fragerunde nach dem Senden', () => {
  it('fasst Annahmen und Abweichungen der gesendeten Antwort zusammen und nennt das Ziel', () => {
    const { wrapper } = mountBlock()
    expect(wrapper.get('[data-test="grilling-summary-assumed"]').text()).toContain('Zielgruppe')
    const deviated = wrapper.get('[data-test="grilling-summary-deviated"]').text()
    expect(deviated).toContain('Abweichungen · 2')
    expect(deviated).toContain('Eigene Antwort: Beides, je nach Schwere')
    expect(deviated).toContain('Empfehlung: Eine Woche')
    expect(wrapper.find('[data-test="grilling-summary-open"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="grilling-adoption"]').text()).toContain('docs/spec.md')
    expect(wrapper.find('[data-test="grilling-step-audience"]').exists()).toBe(false)
  })

  it('zeigt Kommentare der gesendeten Antworten und einen eigenen Text, der wie eine Option heißt, als Text', () => {
    const { wrapper } = mountBlock({
      ...item,
      sent: {
        ...item.sent!,
        values: { audience: 'pilot', feedback: 'inbox', duration: 'two' },
        answers: [
          { stepId: 'audience', optionId: 'pilot' },
          { stepId: 'feedback', text: 'inbox' },
          { stepId: 'duration', optionId: 'two', comment: 'Bei Bedarf verlängern' }
        ]
      }
    })
    const deviated = wrapper.get('[data-test="grilling-summary-deviated"]').text()
    expect(deviated).toContain('Eigene Antwort: inbox')
    expect(deviated).toContain('Bei Bedarf verlängern')
  })

  it('Abbrechen nach der Vorschau schreibt nichts', async () => {
    const { wrapper, api, click } = mountBlock()
    await click('adoption-review')
    expect(wrapper.get('[data-test="grilling-adoption"]').text()).toContain('## Release planen')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Abbrechen')
      ?.trigger('click')
    expect(api.interactions.adopt).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="adoption-confirm"]').exists()).toBe(false)
  })

  it('zeigt eine Änderung der Datei, lädt den neuen Stand und übernimmt erst danach', async () => {
    const { wrapper, api, click } = mountBlock()
    await click('adoption-review')
    await click('adoption-confirm')
    expect(api.interactions.adopt).toHaveBeenLastCalledWith({ interactionId: 'i16', version: 1, fileVersion: 'v1' })
    expect(wrapper.get('[data-test="adoption-problem"]').text()).toBe('Datei geändert, Vorschau neu berechnet')
    expect(wrapper.get('[data-test="grilling-adoption"]').text()).toContain('# Spezifikation geändert')
    await click('adoption-confirm')
    expect(api.interactions.adopt).toHaveBeenLastCalledWith({ interactionId: 'i16', version: 1, fileVersion: 'v2' })
    expect(wrapper.get('[data-test="adoption-status"]').text()).toBe('Übernommen')
    expect(wrapper.find('[data-test="adoption-problem"]').exists()).toBe(false)
  })

  it('nennt einen schon übernommenen Abschnitt, ohne zu schreiben', async () => {
    const { wrapper, api, click } = mountBlock()
    api.answer(interactions.adoptionPreview, () => ({ ...preview('v3', ''), adopted: true }))
    await click('adoption-review')
    expect(wrapper.get('[data-test="adoption-status"]').text()).toBe('Bereits übernommen')
    expect(api.interactions.adopt).not.toHaveBeenCalled()
  })

  // Ticket 38: Die Vorschau nennt für jeden Dokumenttyp Art, Ziel und Fassung.
  it('nennt Art, Ziel und Fassung eines Tickets in der Vorschau', async () => {
    const ticket = '.scratch/release/issues/07-pilot.md'
    const round = v.parse(grillingFrameSchema, { ...quick.example.content, document: { kind: 'ticket', path: ticket } })
    const { wrapper, api, click } = mountBlock({ ...item, grilling: round })
    api.answer(interactions.adoptionPreview, () => ({ ...preview('v1', '# 07'), kind: 'ticket', path: ticket }))
    const head = wrapper.get('[data-test="grilling-adoption"]')
    expect(head.attributes('aria-label')).toBe('Ticket')
    expect(head.text()).toContain(ticket)
    await click('adoption-review')
    expect(wrapper.get('[data-test="adoption-version"]').text()).toBe('Aus Version 1')
    expect(api.interactions.adopt).not.toHaveBeenCalled()
  })

  it('nennt eine neue Datei mit der Fassung', async () => {
    const { wrapper, api, click } = mountBlock()
    api.answer(interactions.adoptionPreview, () => ({ ...preview('v1', ''), fileVersion: null }))
    await click('adoption-review')
    expect(wrapper.get('[data-test="adoption-version"]').text()).toBe('Aus Version 1 · Neue Datei')
  })

  // Ticket 19, 38: Ein verknüpftes Ticket ist ein weiteres Ziel mit eigener Vorschau.
  it('bietet ein verknüpftes Ticket als eigenes Ziel an und fragt dessen Vorschau ab', async () => {
    const ticket = '.scratch/release/issues/07-pilot.md'
    const { wrapper, api } = mountBlock()
    useInteractionLinksStore().manual = { i16: [{ kind: 'ticket', path: ticket }] }
    await flushPromises()
    const sections = wrapper.findAll('[data-test="grilling-adoption"]')
    expect(sections.map((section) => section.attributes('data-path'))).toEqual(['docs/spec.md', ticket])
    expect(sections[1]!.attributes('aria-label')).toBe('Ticket')
    await sections[1]!.get('[data-test="adoption-review"]').trigger('click')
    await flushPromises()
    expect(api.interactions.adoptionPreview).toHaveBeenLastCalledWith({
      interactionId: 'i16',
      version: 1,
      target: { kind: 'ticket', path: ticket }
    })
  })

  // Ticket 38/1: Bei einer Konfiguration gehört die Stelle zum Ziel; der Kopf nennt Datei und Mitglied.
  it('nennt bei einer Konfiguration Datei und Stelle des Mitglieds', () => {
    const config = { kind: 'config' as const, path: entryPath('tsconfig.json'), pointer: '/compilerOptions/strict' }
    const { wrapper } = mountBlock({ ...item, grilling: { ...grilling, document: config } })
    const head = wrapper.get('[data-test="grilling-adoption"] .head').text()
    expect(head).toContain('tsconfig.json')
    expect(head).toContain('/compilerOptions/strict')
  })
})
