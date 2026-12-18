import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useTemplateEdits } from '@src/renderer/src/composables/use-template-edits'
import type { SessionTemplate } from '@src/shared/workflow/templates'

const template = (id: string) => ({ id, prompt: 'Prompt ' + id }) as SessionTemplate

function setup() {
  const selected = ref<SessionTemplate | undefined>(template('a'))
  const edits = useTemplateEdits(
    () => selected.value,
    () => (selected.value ? 'gefüllt ' + selected.value.id : '')
  )
  return { selected, edits }
}

describe('useTemplateEdits: Text des Prompts je Vorlage (infrastructure/27)', () => {
  it('zeigt den gefüllten Text, bis man ihn ändert; zurücksetzen stellt ihn wieder her', () => {
    const { edits } = setup()
    expect(edits.text.value).toBe('gefüllt a')
    expect(edits.edited.value).toBe(false)
    edits.text.value = 'eigen'
    expect(edits.text.value).toBe('eigen')
    expect(edits.edited.value).toBe(true)
    edits.reset()
    expect(edits.text.value).toBe('gefüllt a')
  })

  it('behält geänderte Texte je Vorlage beim Wechsel; ohne Vorlage gibt es keinen Text', () => {
    const { selected, edits } = setup()
    edits.text.value = 'eigen a'
    selected.value = template('b')
    expect(edits.text.value).toBe('gefüllt b')
    selected.value = template('a')
    expect(edits.text.value).toBe('eigen a')
    selected.value = undefined
    edits.text.value = 'verloren'
    expect(edits.text.value).toBe('')
  })
})
