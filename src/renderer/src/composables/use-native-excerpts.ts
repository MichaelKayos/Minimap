/**
 * Einen Arbeitsstand aus Gesprächsauszügen anlegen (M15, Ticket 59; D07, D09, Clickdummy „Aus Chat
 * erstellen“): erst Auszüge ausdrücklich wählen, dann den Entwurf mit Name, Vorlage und Ziel
 * bearbeiten, erst „Anlegen“ schreibt. Abbrechen schreibt nichts. Quellchat und sein Entwurf,
 * die Arbeitskopie und offene Stände samt ihren Entwürfen bleiben unverändert; der neue Stand wird
 * keiner Session zugeordnet und erhält keine Freigabe.
 */
import { computed, ref, shallowRef } from 'vue'
import { WORK_CONTEXT_LIMITS } from '../../../shared/work-contexts/model'
import type { TemplateId } from '../../../shared/work-contexts/templates'
import { excerptDraft, excerptsOf } from '../sessions/native-excerpts'
import type { NativeRow } from '../sessions/native-timeline'
import { useWorkContextsStore } from '../stores/work-contexts'

export interface ExcerptProps {
  rows: NativeRow[]
  texts: Map<string, string>
  title: string
}

export function useNativeExcerpts(props: ExcerptProps) {
  const contexts = useWorkContextsStore()
  const excerpts = computed(() => excerptsOf(props.rows, props.texts))
  const chosen = ref<string[]>([])
  const step = ref<'choose' | 'draft' | 'created'>('choose')
  const name = ref(props.title.slice(0, WORK_CONTEXT_LIMITS.title))
  const template = ref<TemplateId>('feature')
  const goal = ref('')
  const busy = ref(false)
  const failed = ref(false)
  const created = shallowRef<{ id: string; title: string }>()
  const ready = computed(() => !!name.value.trim() && !busy.value)

  /** Der Entwurf aus der Auswahl; bearbeitet wird er danach im Feld. */
  function review() {
    if (!chosen.value.length) return
    goal.value = excerptDraft(excerpts.value, chosen.value)
    step.value = 'draft'
  }
  async function create() {
    if (!ready.value || step.value !== 'draft') return
    busy.value = true
    failed.value = false
    const text = goal.value.trim()
    const entries = text ? [{ id: crypto.randomUUID(), section: 'goal', text }] : []
    const made = await contexts.add(name.value.trim(), entries, template.value).catch(() => undefined)
    busy.value = false
    if (!made) {
      failed.value = true
      return
    }
    created.value = { id: made.id, title: made.title }
    step.value = 'created'
  }
  return { excerpts, chosen, step, name, template, goal, busy, failed, created, ready, review, create }
}
