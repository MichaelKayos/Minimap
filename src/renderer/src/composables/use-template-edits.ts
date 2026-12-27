import { computed, ref } from 'vue'
import type { SessionTemplate } from '../../../shared/workflow/templates'
import { textOf, withEdit, withoutEdit } from '../workflow/template-picker'

/**
 * Der Text des Prompts in der Auswahl der Vorlage (session-templates/05; aus TemplatePicker.vue
 * gezogen, infrastructure/27): gilt für genau diese Session, die Vorlage bleibt, wie sie ist. Geänderte
 * Texte bleiben je Vorlage stehen, solange der Dialog offen ist; wer zwischen Vorlagen wechselt,
 * verliert nichts. `reset` stellt den gefüllten Text der gewählten Vorlage wieder her.
 */
export function useTemplateEdits(selected: () => SessionTemplate | undefined, filled: () => string) {
  const edits = ref<Record<string, string>>({})
  const text = computed({
    get: () => textOf(edits.value, selected(), filled()),
    set: (value: string) => {
      const template = selected()
      if (template) edits.value = withEdit(edits.value, template.id, value)
    }
  })
  const edited = computed(() => text.value !== filled())

  function reset(): void {
    const id = selected()?.id
    if (id) edits.value = withoutEdit(edits.value, id)
  }

  return { text, edited, reset }
}
