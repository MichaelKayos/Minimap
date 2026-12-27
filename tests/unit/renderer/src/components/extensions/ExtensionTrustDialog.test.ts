/**
 * Die Vertrauensfrage je Ordner (erweiterungen/11, Q7, Abnahme 06): je Erweiterung Name, Kennung mit Version, „neu“
 * oder „geändert“ und ihre Teile; eine Zeile zum Risiko nur, wenn eine Node braucht. Der Fokus steht auf „Nicht
 * starten“; Esc, ✕ und das Verschwinden zählen als Nein.
 */
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'
import ExtensionTrustDialog from '@src/renderer/src/components/extensions/ExtensionTrustDialog.vue'

const entry = (id: string, parts: ExtensionEntry['parts'], change?: ExtensionEntry['change']): ExtensionEntry => ({
  id,
  name: { en: `Name ${id}` },
  version: '1.0.0',
  origin: 'folder',
  state: { kind: 'untrusted' },
  parts,
  ...(change && { change })
})

const mount = (entries: ExtensionEntry[]) =>
  mountWithApp(ExtensionTrustDialog, { props: { folder: 'minimap', entries }, attach: true }).wrapper

describe('ExtensionTrustDialog', () => {
  it('beim ersten Mal: Titel mit dem Ordner, je Erweiterung Name, Kennung, Version und Teile', () => {
    const wrapper = mount([entry('team', 'files'), entry('linter', 'renderer')])
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Erweiterungen aus „minimap“ vertrauen?')
    expect(wrapper.findAll('li').map((li) => li.text())).toEqual([
      'Name teamteam · 1.0.0nur Dateien',
      'Name linterlinter · 1.0.0Oberfläche'
    ])
    wrapper.unmount()
  })

  it('nach einer Änderung: eigener Titel, „neu“ und „geändert“ je Erweiterung', () => {
    const wrapper = mount([entry('team', 'files', 'new'), entry('linter', 'renderer', 'changed')])
    expect(wrapper.get('h1').text()).toBe('Geänderte Erweiterungen vertrauen?')
    expect(wrapper.findAll('.change').map((one) => one.text())).toEqual(['neu', 'geändert'])
    wrapper.unmount()
  })

  it('eine Zeile zum Risiko nur, wenn eine Erweiterung Node braucht (Abnahme 06)', () => {
    const without = mount([entry('team', 'renderer')])
    expect(without.find('.risk').exists()).toBe(false)
    without.unmount()
    const withNode = mount([entry('team', 'renderer'), entry('linter', 'main')])
    expect(withNode.get('.risk').text()).toBe('Erweiterungen mit Node laufen mit deinen Rechten.')
    expect(withNode.get('dialog').attributes('aria-describedby')).toBe(withNode.get('.risk').attributes('id'))
    withNode.unmount()
  })

  it('der Fokus steht auf „Nicht starten“, nicht auf „Vertrauen und starten“', () => {
    const wrapper = mount([entry('team', 'main')])
    const buttons = wrapper.findAll('.actions button')
    expect(buttons.map((one) => one.text())).toEqual(['Nicht starten Esc', 'Vertrauen und starten'])
    expect(buttons.map((one) => (one.element as HTMLButtonElement).autofocus)).toEqual([true, false])
    wrapper.unmount()
  })

  it('„Vertrauen und starten“ antwortet ja, einmal; Esc antwortet nein', async () => {
    const wrapper = mount([entry('team', 'main')])
    await wrapper.get('button.primary').trigger('click')
    const cancel = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(cancel)
    expect(wrapper.emitted('answer')).toEqual([[true]])
    wrapper.unmount()

    const other = mount([entry('team', 'main')])
    other.get('dialog').element.dispatchEvent(new Event('cancel', { cancelable: true }))
    expect(other.emitted('answer')).toEqual([[false]])
    other.unmount()
  })

  it('✕ zählt als nein', async () => {
    const wrapper = mount([entry('team', 'main')])
    await wrapper.get('button.close').trigger('click')
    expect(wrapper.emitted('answer')).toEqual([[false]])
    wrapper.unmount()
  })
})
