// native-agent-sessions/56: Die Überlegung als ruhige, eingeklappte Zeile.
import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeReasoning from '@src/renderer/src/components/sessions/NativeReasoning.vue'
import type { ReasoningRow } from '@src/renderer/src/sessions/native-reasoning-timeline'

const row = (patch: Partial<ReasoningRow> = {}): ReasoningRow => ({
  id: 'r2',
  kind: 'reasoning',
  text: 'Erst lesen.',
  redacted: false,
  state: 'running',
  durationMs: 0,
  ...patch
})

it('zeigt während des Laufs nur das Statuswort und danach die Dauer, ohne selbst aufzuklappen', async () => {
  const { wrapper } = mountWithApp(NativeReasoning, { props: { row: row() } })
  const details = wrapper.get<HTMLDetailsElement>('details')
  expect(wrapper.get('summary').text()).toBe('überlegt')
  expect(details.element.open).toBe(false)
  await wrapper.setProps({ row: row({ text: 'Erst lesen. Dann ändern.', state: 'done', durationMs: 4200 }) })
  expect(wrapper.get('summary').text()).toBe('Überlegt · 4,2 s')
  expect(details.element.open).toBe(false)
  await wrapper.setProps({ row: row({ state: 'interrupted', durationMs: 3000 }) })
  expect(wrapper.get('summary').text()).toBe('Überlegung unterbrochen · 3 s')
})

it('öffnet den Text nur über die Zusammenfassung und hält ihn aus jeder Ansage heraus', async () => {
  const { wrapper } = mountWithApp(NativeReasoning, { props: { row: row({ state: 'done', durationMs: 900 }) } })
  const details = wrapper.get<HTMLDetailsElement>('details')
  // Eine Zusammenfassung ist ein eigenes Bedienelement: per Tab erreichbar, Enter und Leertaste klappen auf, der
  // Zustand „erweitert“ wird angesagt.
  expect(details.element.firstElementChild?.tagName).toBe('SUMMARY')
  details.element.open = true
  expect(wrapper.get('.thought').text()).toBe('Erst lesen.')
  expect(wrapper.find('[aria-live], [role="status"], [role="alert"]').exists()).toBe(false)
  expect(wrapper.get('summary').attributes('data-find-text')).toBeDefined()
  expect(wrapper.get('.thought').attributes('data-find-text')).toBeUndefined()
})

it('bietet ohne Text und bei verschlüsselter Überlegung nichts zum Aufklappen', () => {
  for (const patch of [{ text: '' }, { text: '', redacted: true }]) {
    const { wrapper } = mountWithApp(NativeReasoning, {
      props: { row: row({ ...patch, state: 'done', durationMs: 1500 }) }
    })
    expect(wrapper.find('details').exists()).toBe(false)
    expect(wrapper.text()).toBe('Überlegt · 1,5 s')
  }
})

it('spricht Englisch aus dem Katalog', () => {
  const { wrapper } = mountWithApp(NativeReasoning, { props: { row: row() }, language: 'en' })
  expect(wrapper.get('summary').text()).toBe('thinking')
})
