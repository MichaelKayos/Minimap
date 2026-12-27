import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ConfigSourceLine from '@src/renderer/src/components/workflow/ConfigSourceLine.vue'
import { seedWorkflow, settle } from './test-support'

type Props = { conflict?: 'save' | 'outside'; busy?: boolean }

function mountLine(props: Props = {}, store: { source?: 'repo' | 'local'; problem?: 'invalid' | 'version' } = {}) {
  const seeded = seedWorkflow()
  seeded.workflow.configSource = store.source ?? 'local'
  seeded.workflow.configProblem = store.problem
  const mounted = mountWithApp(ConfigSourceLine, {
    props: { conflict: undefined, busy: false, ...props },
    pinia: seeded.pinia
  })
  return { ...mounted, ...seeded }
}

describe('ConfigSourceLine', () => {
  it('sagt lokal „Nur auf diesem Rechner“ und bietet „Im Repository speichern“ an', () => {
    const { wrapper } = mountLine()
    expect(wrapper.get('.where').text()).toBe('Nur auf diesem Rechner')
    expect(wrapper.get('button.store').text()).toBe('Im Repository speichern')
    wrapper.unmount()
  })

  it('sagt im Repository, wo die Datei liegt (die Datei als Code), und bietet nichts an', () => {
    const { wrapper } = mountLine({}, { source: 'repo' })
    expect(wrapper.get('.where').text()).toBe('Liegt im Repository: .minimap/workflow.json')
    expect(wrapper.get('.where code').text()).toBe('.minimap/workflow.json')
    expect(wrapper.find('button.store').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt eine kaputte Datei rot und bietet dann nichts an: Es gilt die lokale', () => {
    const { wrapper } = mountLine({}, { problem: 'invalid' })
    expect(wrapper.get('.config-notice.error').text()).toBe(
      '.minimap/workflow.json lässt sich nicht lesen. Es gilt die Konfiguration auf diesem Rechner.'
    )
    expect(wrapper.get('.config-notice.error').attributes('role')).toBe('alert')
    expect(wrapper.get('.where').text()).toBe('Nur auf diesem Rechner')
    expect(wrapper.find('button.store').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt nach dem Speichern das Ergebnis, auch einen Fehler als Warnung', async () => {
    const { wrapper, workflow } = mountLine()
    const store = vi
      .spyOn(workflow, 'storeConfigInRepo')
      .mockResolvedValue({ ok: true, message: 'Die Konfiguration liegt jetzt in `.minimap/workflow.json`.' })
    await wrapper.get('button.store').trigger('click')
    await settle()
    expect(wrapper.get('.source-result').text()).toBe('Die Konfiguration liegt jetzt in .minimap/workflow.json.')
    expect(wrapper.get('.source-result').attributes('role')).toBe('status')
    store.mockResolvedValue({ ok: false, message: 'Gescheitert' })
    await wrapper.get('button.store').trigger('click')
    await settle()
    expect(wrapper.get('.source-result').classes()).toContain('error')
    expect(wrapper.get('.source-result').attributes('role')).toBe('alert')
    wrapper.unmount()
  })

  it('speichert nicht doppelt und sperrt den Knopf, solange gespeichert wird oder der Abschnitt schreibt', async () => {
    let finish: (value: { ok: boolean; message: string }) => void = () => undefined
    const { wrapper, workflow } = mountLine()
    const store = vi.spyOn(workflow, 'storeConfigInRepo').mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await wrapper.get('button.store').trigger('click')
    expect(wrapper.get('button.store').text()).toBe('Wird gespeichert …')
    await wrapper.get('button.store').trigger('click')
    expect(store).toHaveBeenCalledTimes(1)
    finish({ ok: true, message: 'x' })
    await settle()
    await wrapper.setProps({ busy: true })
    expect(wrapper.get('button.store').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('fragt bei einem neuen Stand: „Neu laden“ oder „Weiter bearbeiten“', async () => {
    const { wrapper } = mountLine({ conflict: 'outside' })
    expect(wrapper.get('.config-notice[role="alert"] strong').text()).toBe(
      'Die Konfiguration wurde außerhalb geändert.'
    )
    await wrapper.findAll('.notice-actions button')[0]!.trigger('click')
    await wrapper.findAll('.notice-actions button')[1]!.trigger('click')
    expect(wrapper.emitted('reload')).toHaveLength(1)
    expect(wrapper.emitted('keep')).toHaveLength(1)
    await wrapper.setProps({ conflict: 'save' })
    expect(wrapper.get('.config-notice[role="alert"] strong').text()).toContain('wurde inzwischen geändert')
    await wrapper.setProps({ conflict: undefined })
    expect(wrapper.find('.notice-actions').exists()).toBe(false)
    wrapper.unmount()
  })
})
