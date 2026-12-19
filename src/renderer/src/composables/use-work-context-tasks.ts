import { computed, ref, watch } from 'vue'
import { useMessages } from './use-i18n'
import { useWorkContextStructureStore } from '../stores/work-context-structure'
import { useWorkContextsStore } from '../stores/work-contexts'
import type { WorkContextEntry } from '../../../shared/work-contexts/entries'
import { lifecycleBlocks } from '../../../shared/work-contexts/lifecycle'
import { addTask, parseTask, toggleTask } from '../../../shared/work-contexts/tasks'

type Priority = Parameters<typeof addTask>[0]['priority']

/**
 * Offene Aufgaben eines Arbeitsstands anlegen und erledigen (M15, Ticket 54; D35, D42), in der
 * Kurzansicht rechts wie im Inhalt des Editors: Das ändert den bestätigten Inhalt sofort, nie einen
 * Entwurf, und verschiebt kein Board-Ticket. Der Nutzer schreibt auch in einen pausierten Stand;
 * abgeschlossen und archiviert sperren alle. Eine Ablehnung des Bestands steht als Grund da, bis die
 * nächste Änderung gelingt. Der Entwurf einer neuen Aufgabe bleibt nach Abbrechen stehen.
 */
export function useWorkContextTasks(id: () => string) {
  const t = useMessages()
  const contexts = useWorkContextsStore()
  const structure = useWorkContextStructureStore()
  const context = computed(() => (contexts.current?.id === id() ? contexts.current : undefined))
  const entries = computed(() => context.value?.entries ?? [])
  const state = computed(() => context.value?.state ?? 'active')
  const editable = computed(() => !!context.value && !lifecycleBlocks(state.value, 'user'))
  const openTasks = computed(() =>
    entries.value
      .filter((entry) => entry.section === 'open-tasks' && entry.text.trim())
      .map((entry) => ({ entry, ...parseTask(entry.text) }))
  )

  const adding = ref(false)
  const description = ref('')
  const priority = ref('')
  const busy = ref(false)
  const refused = ref<string>()
  watch(editable, (now) => {
    if (!now) adding.value = false
  })

  async function change(changes: Parameters<typeof structure.apply>[1]): Promise<boolean> {
    if (!editable.value) return false
    const done = await structure.apply(id(), changes)
    const problem = contexts.problem
    refused.value = done || !problem ? undefined : t.value.workContexts.problems[problem.reason]
    return done
  }

  async function add(text: string, chosen: Priority): Promise<void> {
    if (busy.value) return
    busy.value = true
    const done = await change([addTask({ text, priority: chosen })])
    busy.value = false
    if (!done) return
    description.value = ''
    priority.value = ''
    adding.value = false
  }
  function complete(entry: WorkContextEntry): void {
    void change(toggleTask(entry))
  }

  return { context, entries, state, editable, openTasks, adding, description, priority, busy, refused, add, complete }
}
