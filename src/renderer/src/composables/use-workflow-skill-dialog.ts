import { computed, ref, shallowRef, watch } from 'vue'
import type { Language } from '../../../shared/i18n'
import type { SkillStatus, SkillTarget } from '../../../shared/workflows/skill'
import { useWorkflowSkillsStore } from '../stores/workflow-skills'
import { useWorkflowsStore } from '../stores/workflows'
import { currentLanguage } from './use-i18n'
import { dialogPreselect, elementNames } from '../workflows/skill-dialog-view'
import {
  dialogTargets,
  skillFailures,
  skillPlan,
  keepSelection,
  type SkillFailure,
  type SkillMode
} from '../workflows/skill-dialog'

interface SkillSubject {
  mode: SkillMode
  id: string
  version: string
  /** Die Sprache des eingerichteten Skills, wenn bekannt; sonst die der App (S10). */
  initialLanguage?: Language | undefined
}

/**
 * Der Dialog „Als Skill speichern …“ (workflows/32): liest den Stand je Ziel in der gewählten Sprache (vorbelegt mit
 * der des eingerichteten Skills, sonst der App), wählt einmal
 * vor, schreibt nach Bestätigung und bleibt bei `file-changed` mit dem neuen Stand offen. Nur die letzte Lesung
 * zählt; Schreiben nimmt genau die Anfrage, deren Stand der Dialog zeigt. Die Namen der Elemente für die Hinweise
 * kommen aus der geöffneten Fassung, wenn sie die des Dialogs ist; sonst stehen die IDs da.
 */
export function useWorkflowSkillDialog(subject: () => SkillSubject, done: () => void) {
  const store = useWorkflowSkillsStore()
  const opened = useWorkflowsStore().base?.definition
  const names = elementNames(
    opened && opened.id === subject().id && opened.version === subject().version ? opened : undefined
  )
  const language = ref<Language>(subject().initialLanguage ?? currentLanguage())
  const status = shallowRef<SkillStatus>()
  const shown = shallowRef<{ id: string; version: string; language: Language }>()
  const loading = ref(true)
  const failed = ref(false)
  const busy = ref(false)
  const changed = ref(false)
  const failures = ref<SkillFailure[]>([])
  /** Eine Anfrage zum Schreiben kam nicht an. */
  const lost = ref(false)
  const selected = ref<SkillTarget[]>()
  const targets = computed(() => dialogTargets(status.value))
  const plan = computed(() => skillPlan(targets.value, selected.value ?? [], subject().mode))
  let generation = 0

  async function load() {
    const token = ++generation
    const { id, version, mode } = subject()
    const request = { id, version, language: language.value }
    loading.value = true
    const [next, connected] = await Promise.all([store.state(request), selected.value ? [] : store.connected()])
    if (token !== generation) return
    loading.value = false
    status.value = next
    shown.value = request
    failed.value = !next
    const found = dialogTargets(next)
    if (found.length)
      selected.value = selected.value
        ? keepSelection(selected.value, found, mode)
        : dialogPreselect(found, connected, mode)
  }
  watch(language, load, { immediate: true })

  function toggle(target: SkillTarget, on: boolean) {
    const rest = (selected.value ?? []).filter((item) => item !== target)
    selected.value = on ? [...rest, target] : rest
  }

  async function submit() {
    const request = shown.value
    const { writes, renames, removes, replace, ready } = plan.value
    if (!request || !ready || busy.value || loading.value) return
    busy.value = true
    changed.value = false
    lost.value = false
    const results =
      subject().mode === 'remove'
        ? await store.remove(request.id, replace, removes)
        : await store.save(request, replace, writes, renames)
    busy.value = false
    const found = skillFailures(results)
    failures.value = found ?? []
    if (found && !found.length) return done()
    changed.value = !!found?.some((item) => item.reason === 'file-changed')
    lost.value = !found
    await load()
  }

  return {
    language,
    status,
    targets,
    selected,
    plan,
    loading,
    failed,
    busy,
    changed,
    failures,
    lost,
    names,
    toggle,
    submit
  }
}
