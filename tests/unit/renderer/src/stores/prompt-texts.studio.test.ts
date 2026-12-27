/**
 * Bausteine in der Vorlage „Clickdummy“ des Studios (cli-aufrufe/23): „Prototyp erstellen“ nimmt die wirksamen
 * Prompttexte aus dem Vertrag, mit Abweichungen. Liegt beim Studio, damit die Probe „Entfernen“ ihn mitnimmt.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { fakeApi } from '../../../api-module'

it('„Prototyp erstellen“ setzt die Bausteine der Vorlage „Clickdummy“ ein', async () => {
  const api = fakeApi()
  const language = currentLanguage()
  api.answer(contract.prompts.texts, () => ({
    language,
    texts: [
      {
        id: 'block.claude-md-und-agents' as const,
        language,
        text: 'Lies nur AGENTS.md',
        default: PROMPT_CATALOGUE.texts[language]['block.claude-md-und-agents'],
        state: 'overridden' as const,
        placeholders: [],
        variables: [],
        locked: [],
        fixed: false,
        limit: 20_000
      }
    ]
  }))
  setActivePinia(createPinia())
  useWorkflowTemplatesStore().fillBlocksOf('')
  await flushPromises()
  useStudioStore().createWithSession()
  const dialog = useDialogsStore().open
  const prompt = dialog?.kind === 'new-session' ? dialog.preset?.prompt : undefined
  expect(prompt).toContain('Lies nur AGENTS.md')
  expect(prompt).not.toContain('{{')
})
