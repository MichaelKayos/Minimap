/**
 * Reiter „Variablen“ (cli-aufrufe/38, Clickdummy 37): der lesende Katalog aus dem Verzeichnis, Gruppen je Kontext,
 * Anker je Eintrag, Beispielwerte aus dem Kontext und „leer“ ohne ihn; Filter und Zählung.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { templateVariables } from '@src/shared/template-variables/registry'
import type { TemplateContext, TemplateVariable } from '@src/shared/template-variables/types'
import TemplateVariableCatalog from '@src/renderer/src/components/workflow/TemplateVariableCatalog.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => mounted?.unmount())

const context: TemplateContext = {
  language: 'de',
  environment: { name: 'nordlicht', path: '/beispiel/nordlicht' },
  date: '2026-12-22',
  git: { branch: 'feature/passwort', base: 'main' }
}

function catalog(props: Record<string, unknown> = {}, language: 'de' | 'en' = 'de') {
  const { wrapper } = mountWithApp(TemplateVariableCatalog, {
    language,
    props: { context, repository: true, ...props }
  })
  mounted = wrapper
  return wrapper
}

const row = (wrapper: ReturnType<typeof catalog>, id: string) => wrapper.get(`[data-setting="variable-${id}"]`)

describe('Katalog der Vorlagenvariablen (cli-aufrufe/38)', () => {
  it('je Variable des Verzeichnisses eine Zeile mit Anker `variable-<id>` als `id` und `data-setting`', () => {
    const wrapper = catalog()
    const rows = wrapper.findAll('.catalog-row')
    expect(rows.map((one) => one.attributes('data-setting'))).toEqual(
      templateVariables.map((variable) => `variable-${variable.id}`)
    )
    expect(row(wrapper, 'branch').attributes('id')).toBe('variable-branch')
    expect(wrapper.get('.catalog-count').text()).toBe(`${templateVariables.length} Variablen`)
  })

  it('eine Test-Variable im Verzeichnis erscheint ohne Änderung der Oberfläche, in ihrer Gruppe', () => {
    const probe: TemplateVariable = {
      id: 'probe',
      names: { de: 'probe-de', en: 'probe-en' },
      description: 'branch',
      context: 'app',
      uses: [{ use: 'cli', required: true }],
      resolve: () => 'Probewert'
    }
    const wrapper = catalog({ variables: [...templateVariables, probe] })
    const probeRow = row(wrapper, 'probe')
    expect(probeRow.findAll('.names code').map((code) => code.text())).toEqual(['{{probe-de}}', '{{probe-en}}'])
    expect(probeRow.get('.catalog-uses').text()).toContain('Aufruf (Pflicht)')
    expect(probeRow.get('.catalog-value').text()).toContain('Probewert')
    expect(probeRow.element.closest('section')?.querySelector('h2')?.textContent).toBe('App')
  })

  it('Beispielwerte aus dem Kontext, nur lesend; ohne Kontext „leer“', () => {
    const wrapper = catalog()
    expect(row(wrapper, 'branch').get('.catalog-value').text()).toContain('feature/passwort')
    expect(row(wrapper, 'environment').get('.catalog-value').text()).toContain('/beispiel/nordlicht')
    expect(row(wrapper, 'ticket-title').get('.catalog-value .empty').text()).toBe('leer')
    expect(wrapper.find('.catalog-value input, .catalog-value textarea').exists()).toBe(false)
    expect(wrapper.get('.catalog-source').text()).toBe('Kein Ticket gewählt')
  })

  it('nennt das Ticket der Beispielwerte und „Kein Git-Repository“ ohne Repository', () => {
    const wrapper = catalog({ ticket: 'Passwort vergessen', repository: false })
    expect(wrapper.get('.catalog-source').text()).toContain('Ticket: Passwort vergessen')
    expect(wrapper.get('.catalog-source').text()).toContain('Kein Git-Repository')
  })

  it('Filter nach Text und nach Ort, Zählung; ohne Treffer „Keine Treffer“', async () => {
    const wrapper = catalog()
    await wrapper.get('.catalog-filter').setValue('{{branch}}')
    expect(wrapper.findAll('.catalog-row').map((one) => one.attributes('data-setting'))).toEqual(['variable-branch'])
    expect(wrapper.get('.catalog-count').text()).toBe(`1 von ${templateVariables.length}`)
    await wrapper.get('.catalog-filter').setValue('tiket')
    expect(wrapper.get('.catalog-none').text()).toBe('Keine Treffer')
    await wrapper.get('.catalog-filter').setValue('')
    await wrapper.get('.catalog-use').setValue('cli')
    const cli = templateVariables.filter((variable) => variable.uses.some(({ use }) => use === 'cli'))
    expect(wrapper.findAll('.catalog-row')).toHaveLength(cli.length)
  })

  it('Englisch: Namen in der Sprache der App zuerst, Gruppen und Orte aus dem Katalog', () => {
    const wrapper = catalog({}, 'en')
    expect(
      row(wrapper, 'date')
        .findAll('.names code')
        .map((code) => code.text())
    ).toEqual(['{{date}}', '{{datum}}'])
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toContain('Environment')
    expect(row(wrapper, 'branch').get('.catalog-uses').text()).toContain('Invocation')
  })
})
