/**
 * Bausteine in Vorlagen, die die Oberfläche füllt (cli-aufrufe/23): Vorschau und Start nehmen die wirksamen
 * Prompttexte aus dem Vertrag, mit Abweichungen; bis sie da sind, die Vorgaben.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { Language } from '@src/shared/i18n'
import type { PromptTextView } from '@src/shared/prompts/prompt-file'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const view = (id: PromptTextView['id'], language: Language, text: string): PromptTextView => ({
  id,
  language,
  text,
  default: PROMPT_CATALOGUE.texts[language][id],
  state: 'overridden',
  placeholders: [],
  variables: [],
  locked: [],
  fixed: false,
  limit: 20_000
})

let api: FakeApi
let own: string
beforeEach(() => {
  api = fakeApi()
  own = 'Lies AGENTS.md'
  api.answer(contract.prompts.texts, () => ({
    language: currentLanguage(),
    texts: [
      view('block.claude-md-zuerst', currentLanguage(), own),
      view('block.claude-md-und-agents', currentLanguage(), 'Lies nur AGENTS.md')
    ]
  }))
  setActivePinia(createPinia())
})

describe('Bausteine in Vorlagen der Oberfläche', () => {
  it('füllt mit den Vorgaben, bis die Texte da sind, dann mit der Abweichung; ein unbekannter bleibt', async () => {
    const templates = useWorkflowTemplatesStore()
    const text = '{{baustein:claude-md-zuerst}}. {{baustein:nix}}'
    const fallback = PROMPT_CATALOGUE.texts[currentLanguage()]['block.claude-md-zuerst']
    expect(templates.fillTemplate(text, { kind: 'session' })).toBe(`${fallback}. {{baustein:nix}}`)
    await flushPromises()
    expect(templates.fillTemplate(text, { kind: 'session' })).toBe('Lies AGENTS.md. {{baustein:nix}}')
    expect(templates.fillTemplate(text, { kind: 'worktree', worktree: { name: 'w', branch: 'b', base: 'm' } })).toBe(
      'Lies AGENTS.md. {{baustein:nix}}'
    )
  })

  it('liest nach prompts.changed neu', async () => {
    const templates = useWorkflowTemplatesStore()
    templates.fillTemplate('', { kind: 'session' })
    await flushPromises()
    own = 'Lies GEMINI.md'
    api.emit('prompts.changed', { id: 'block.claude-md-zuerst', language: currentLanguage() })
    await flushPromises()
    expect(templates.fillTemplate('{{baustein:claude-md-zuerst}}', { kind: 'session' })).toBe('Lies GEMINI.md')
  })

  it('bleibt bei den Vorgaben, wenn das Lesen scheitert', async () => {
    api.prompts.texts.mockRejectedValue(new Error('weg'))
    const templates = useWorkflowTemplatesStore()
    templates.fillTemplate('', { kind: 'session' })
    await flushPromises()
    expect(templates.fillTemplate('{{baustein:eine-frage}}', { kind: 'session' })).toBe(
      PROMPT_CATALOGUE.texts[currentLanguage()]['block.eine-frage']
    )
  })
})
