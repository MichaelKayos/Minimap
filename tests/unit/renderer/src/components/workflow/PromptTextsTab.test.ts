import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import type { PromptTextId } from '@src/shared/prompts/texts/ids'
import PromptTextsTab from '@src/renderer/src/components/workflow/PromptTextsTab.vue'
import type { ReasonWord } from '@src/renderer/src/workflow/prompt-texts'
import { mountWithApp } from '@tests/unit/mount'
import { fakePrompts } from './prompt-texts-support'

// Reiter „Prompt-Texte“ in Einstellungen › Workflow › Vorlagen (cli-aufrufe/25, Q34, Q39), gegen einen falschen
// Hauptprozess mit den echten Prüfungen.
const words = de.workflow.promptTexts
const catalogue = (id: PromptTextId, language: 'de' | 'en' = 'de') => PROMPT_CATALOGUE.texts[language][id]

async function mountTab(options: { file?: unknown; language?: 'de' | 'en' } = {}) {
  const fake = fakePrompts(options.file)
  const mounted = mountWithApp(PromptTextsTab, { api: fake.api, language: options.language ?? 'de' })
  await flushPromises()
  return { ...mounted, fake }
}

type Wrapper = Awaited<ReturnType<typeof mountTab>>['wrapper']

async function choose(wrapper: Wrapper, id: PromptTextId) {
  await wrapper.get(`button.prompt-item[data-text="${id}"]`).trigger('click')
}

async function type(wrapper: Wrapper, text: string) {
  await wrapper.get('textarea.prompt-text-field').setValue(text)
}

async function save(wrapper: Wrapper) {
  await wrapper.get('button.prompt-save').trigger('click')
  await flushPromises()
}

const field = (wrapper: Wrapper) => wrapper.get<HTMLTextAreaElement>('textarea.prompt-text-field').element
const status = (wrapper: Wrapper) => wrapper.get('.prompt-foot [role="status"]').text()
const button = (wrapper: Wrapper, label: string) =>
  wrapper.findAll('.prompt-actions button').find((b) => b.text() === label)

describe('PromptTextsTab', () => {
  it('steht ohne Props, wählt den ersten Text und zeigt die Liste nach Gruppen mit Ollama-Ergebnissen für sich', async () => {
    const { wrapper } = await mountTab()
    const groups = wrapper.findAll('.prompt-group-name').map((name) => name.text())
    expect(groups[0]).toContain(words.groups.block)
    expect(groups.some((name) => name.startsWith(words.groups['ollama-result']))).toBe(true)
    expect(wrapper.get('.prompt-editor').attributes('data-text')).toBe('block.untrusted')
    expect(wrapper.find('.prompt-item[aria-current="true"]').attributes('data-text')).toBe('block.untrusted')
  })

  it('zeigt Kennung und erste Zeile je Text', async () => {
    const { wrapper } = await mountTab()
    const item = wrapper.get('button.prompt-item[data-text="mail.summary"]')
    expect(item.get('.prompt-item-id').text()).toBe('mail.summary')
    expect(item.get('.prompt-item-line').text()).toBe(catalogue('mail.summary').split('\n')[0])
  })

  it('hält block.untrusted ganz schreibgeschützt: nur lesend, „gesperrt“, keine Knöpfe (Q34)', async () => {
    const { wrapper } = await mountTab()
    await choose(wrapper, 'block.untrusted')
    expect(field(wrapper).readOnly).toBe(true)
    expect(status(wrapper)).toBe(words.states.fixed)
    expect(wrapper.find('.prompt-actions').exists()).toBe(false)
    expect(wrapper.get('button.prompt-item[data-text="block.untrusted"]').text()).toContain(words.states.fixed)
  })

  it('speichert ausdrücklich je Text und Sprache; der nächste Prompt nimmt den gespeicherten Text', async () => {
    const { wrapper, api, fake } = await mountTab()
    await choose(wrapper, 'mail.summary')
    await type(wrapper, 'Fasse kurz zusammen.')
    expect(status(wrapper)).toBe(words.states.draft)
    expect(api.prompts.setOverride).not.toHaveBeenCalled()
    await save(wrapper)
    expect(api.prompts.setOverride).toHaveBeenCalledWith({
      id: 'mail.summary',
      language: 'de',
      text: 'Fasse kurz zusammen.'
    })
    expect(status(wrapper)).toBe(words.states.overridden)
    expect(wrapper.get('button.prompt-item[data-text="mail.summary"]').text()).toContain(
      `DE · ${words.states.overridden}`
    )
    expect(fake.file()).toMatchObject({ texts: { 'mail.summary': { de: { text: 'Fasse kurz zusammen.' } } } })
    // Englisch bleibt Vorgabe.
    await wrapper.get('.prompt-languages button[data-language="en"]').trigger('click')
    expect(field(wrapper).value).toBe(catalogue('mail.summary', 'en'))
    expect(status(wrapper)).toBe(words.states.default)
  })

  it('setzt je Sprache zurück und zeigt bei einer Abweichung die Vorgabe zugeklappt', async () => {
    const file = { texts: { 'mail.summary': { en: { text: 'Short.', base: catalogue('mail.summary', 'en') } } } }
    const { wrapper, api } = await mountTab({ file, language: 'en' })
    await choose(wrapper, 'mail.summary')
    expect(field(wrapper).value).toBe('Short.')
    const details = wrapper.get('details.prompt-default')
    expect(details.attributes('open')).toBeUndefined()
    expect(details.get('pre').text()).toBe(catalogue('mail.summary', 'en').trim())
    await button(wrapper, en.workflow.promptTexts.reset)!.trigger('click')
    await flushPromises()
    expect(api.prompts.resetOverride).toHaveBeenCalledWith({ id: 'mail.summary', language: 'en' })
    expect(field(wrapper).value).toBe(catalogue('mail.summary', 'en'))
    expect(wrapper.find('details.prompt-default').exists()).toBe(false)
  })

  it('nennt „Vorgabe geändert“ mit „Neue Vorgabe“, wenn sich die Vorgabe seit dem Speichern geändert hat', async () => {
    const file = { texts: { 'mail.summary': { de: { text: 'Eigener Text.', base: 'Ältere Vorgabe.' } } } }
    const { wrapper } = await mountTab({ file })
    await choose(wrapper, 'mail.summary')
    expect(status(wrapper)).toBe(words.states['default-changed'])
    expect(wrapper.get('details.prompt-default summary').text()).toBe(words.showNewDefault)
  })

  it('verwirft einen Entwurf und hält ihn beim Wechsel des Texts', async () => {
    const { wrapper } = await mountTab()
    await choose(wrapper, 'mail.summary')
    await type(wrapper, 'Entwurf A')
    await choose(wrapper, 'turn.decision')
    await choose(wrapper, 'mail.summary')
    expect(field(wrapper).value).toBe('Entwurf A')
    expect(wrapper.get('button.prompt-item[data-text="mail.summary"]').text()).toContain(words.states.draft)
    await button(wrapper, words.discard)!.trigger('click')
    expect(field(wrapper).value).toBe(catalogue('mail.summary'))
    expect(status(wrapper)).toBe(words.states.default)
  })

  it('zeigt Platzhalter und gesperrte Teile als Marken, beim Tippen „fehlt“ und „unbekannt“ (Q34)', async () => {
    const { wrapper } = await mountTab()
    await choose(wrapper, 'inbox.section.assignment')
    expect(wrapper.get('.prompt-locks').text()).toContain('{{from}}')
    expect(wrapper.find('.prompt-locks li.missing').exists()).toBe(false)
    await type(wrapper, 'Auftrag von {{ticket}}')
    const missing = wrapper.findAll('.prompt-locks li.missing').map((li) => li.text())
    expect(missing).toContainEqual(expect.stringContaining('{{from}}'))
    expect(missing.find((text) => text.includes('{{from}}'))).toContain(words.missing)
    expect(missing.find((text) => text.includes('{{ticket}}'))).toContain(words.unknown)
  })

  const refusals: [ReasonWord, PromptTextId, (text: string) => string][] = [
    ['empty', 'mail.summary', () => '   '],
    ['too-large', 'review.independent', (text) => text + 'x'.repeat(4001)],
    ['control-character', 'mail.summary', (text) => `${text}\u0007`],
    ['placeholder-unknown', 'inbox.section.assignment', (text) => `${text} {{ticket}}`],
    ['placeholder-missing', 'inbox.section.assignment', (text) => text.replaceAll('{{from}}', '')],
    ['locked-part', 'turn.decision', (text) => text.replaceAll('no_reply', 'nichts')]
  ]

  it.each(refusals)('weist „Speichern“ mit dem Grund %s als Wort ab und speichert nichts', async (reason, id, edit) => {
    const { wrapper, fake } = await mountTab()
    await choose(wrapper, id)
    await type(wrapper, edit(catalogue(id)))
    await save(wrapper)
    expect(status(wrapper)).toBe(words.reasons[reason])
    expect(field(wrapper).getAttribute('aria-invalid')).toBe('true')
    expect(fake.file()).toEqual({})
    // Tippen nimmt den Grund weg, der Entwurf bleibt.
    await type(wrapper, `${field(wrapper).value} `)
    expect(status(wrapper)).toBe(words.states.draft)
  })

  it('nennt „nicht gespeichert“, wenn die Datei nicht schreibbar ist', async () => {
    const { wrapper, fake } = await mountTab()
    fake.lock()
    await choose(wrapper, 'mail.summary')
    await type(wrapper, 'Neu.')
    await save(wrapper)
    expect(status(wrapper)).toBe(words.reasons.unsaved)
  })

  it('nennt „nicht gespeichert“ auch, wenn Speichern oder Zurücksetzen abbricht; der Entwurf bleibt', async () => {
    const file = { texts: { 'mail.summary': { de: { text: 'Kurz.', base: catalogue('mail.summary') } } } }
    const { wrapper, api } = await mountTab({ file })
    const gone = () => {
      throw new Error('weg')
    }
    api.answer(contract.prompts.setOverride, gone)
    api.answer(contract.prompts.resetOverride, gone)
    await choose(wrapper, 'mail.summary')
    await button(wrapper, words.reset)!.trigger('click')
    await flushPromises()
    expect(status(wrapper)).toBe(words.reasons.unsaved)
    await type(wrapper, 'Neu.')
    await save(wrapper)
    expect(status(wrapper)).toBe(words.reasons.unsaved)
    expect(field(wrapper).value).toBe('Neu.')
  })

  it('zeigt den Zähler rot über der Grenze, ohne zu kürzen', async () => {
    const { wrapper } = await mountTab()
    await choose(wrapper, 'review.independent')
    await type(wrapper, 'x'.repeat(4001))
    expect(field(wrapper).value).toHaveLength(4001)
    expect(field(wrapper).hasAttribute('maxlength')).toBe(false)
    expect(wrapper.get('.prompt-foot .prompt-count').classes()).toContain('error')
  })

  it('beginnt mit der Sprache der App und folgt einer Änderung aus einem anderen Fenster', async () => {
    const { wrapper, api } = await mountTab({ language: 'en' })
    await choose(wrapper, 'mail.summary')
    expect(wrapper.get('.prompt-editor').attributes('data-language')).toBe('en')
    await api.prompts.setOverride({ id: 'mail.summary', language: 'en', text: 'From elsewhere.' })
    await flushPromises()
    expect(field(wrapper).value).toBe('From elsewhere.')
  })

  it('filtert die Liste und nennt „Kein Treffer“', async () => {
    const { wrapper } = await mountTab()
    await wrapper.get('input.search').setValue('kein-solcher-text-xyz')
    expect(wrapper.get('.prompt-none').text()).toBe(words.noMatch)
    await wrapper.get('input.search').setValue('inbox.')
    expect(wrapper.findAll('.prompt-item').every((item) => item.attributes('data-text')!.startsWith('inbox.'))).toBe(
      true
    )
  })
})
