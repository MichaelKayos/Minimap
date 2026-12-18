import { computed, onMounted, ref, toRaw } from 'vue'
import type { ProviderPreferences, SavePreferences } from '../../../shared/provider-settings'
import type { SettingValues } from '../../../shared/settings'
import { useProviderSettingsStore } from '../stores/provider-settings'
import { useSettingsStore } from '../stores/settings'

/** Was beim Laden oder Speichern schiefging; `stale` bietet „Neu laden“ an. */
type DraftProblem = 'stale' | 'invalid' | 'failed'

/**
 * Der Entwurf aus dem gespeicherten Stand: ohne `last` und `file`, die nur der Hauptprozess
 * schreibt; nicht gesetzte Rechte gelten als erlaubt. `expected` ist der geladene Stand für
 * die Prüfung auf Änderungen aus einem anderen Fenster (`stale`).
 */
function draftOf(value: ProviderPreferences): SavePreferences {
  const { file: _file, last: _last, ...input } = value
  const copy = structuredClone(input)
  if (copy.policy) {
    copy.policy.autonomous ??= true
    copy.policy.handoffs ??= true
  }
  return { ...copy, expected: input, confirm: false }
}

/** Ob der Entwurf eine Installation oder `direct` abschaltet, die gespeichert noch an sind. */
function disables(input: SavePreferences, previous: ProviderPreferences | undefined): boolean {
  if (!previous) return false
  return input.disabled.some((id) => !previous.disabled.includes(id)) || (previous.direct && !input.direct)
}

/**
 * Entwurf der Gruppe „Anbieter“ auf der Seite Einstellungen (app-rahmen/76, früher der Dialog
 * „Anbieter“): lädt beim Einhängen `ProviderPreferences` und die Tastenkürzel, ändert nur den
 * Entwurf und schreibt erst mit `save`. Schaltet der Entwurf etwas ab, fragt `save` erst
 * (`confirming`); dasselbe, wenn der Hauptprozess `confirm-disable` meldet. Nach dem Speichern
 * steht ein neuer Entwurf aus dem gespeicherten Stand da. Der Entwurf lebt nur mit der
 * Komponente: Wer die Seite verlässt, verwirft ihn ohne Rückfrage (Entscheidung 28).
 */
export function useProviderDraft() {
  const store = useProviderSettingsStore()
  const settings = useSettingsStore()
  const draft = ref<SavePreferences>()
  const actions = ref<SettingValues['providerActions']>({})
  const problem = ref<DraftProblem>()
  const saving = ref(false)
  const confirming = ref(false)
  /** Der Stand von Entwurf und Kürzeln beim letzten Speichern; gleich heißt „Gespeichert“. */
  const savedAs = ref<string>()
  const snapshot = () => JSON.stringify([draft.value, actions.value])
  const saved = computed(() => savedAs.value !== undefined && savedAs.value === snapshot())

  function start(value: ProviderPreferences): void {
    draft.value = draftOf(value)
    actions.value = { ...settings.values.providerActions }
  }

  /** Lädt den gespeicherten Stand und legt den Entwurf neu an; auch „Neu laden“ nach `stale`. */
  async function load(): Promise<void> {
    problem.value = undefined
    confirming.value = false
    savedAs.value = undefined
    try {
      const value = await store.load()
      if (value) start(value)
      else problem.value = 'failed'
    } catch {
      problem.value = 'failed'
    }
  }

  async function write(input: SavePreferences, confirmed: boolean): Promise<void> {
    const reason = await store.save({ ...input, confirm: confirmed })
    if (reason === 'confirm-disable') {
      confirming.value = true
      return
    }
    confirming.value = false
    if (reason) {
      problem.value = reason === 'stale' ? 'stale' : reason === 'invalid-options' ? 'invalid' : 'failed'
      return
    }
    settings.set('providerActions', toRaw(actions.value))
    if (store.current) start(store.current)
    savedAs.value = snapshot()
  }

  /** „Speichern“; mit `confirmed` nach der Rückfrage. */
  async function save(confirmed = false): Promise<void> {
    if (!draft.value || saving.value) return
    const input = toRaw(draft.value)
    if (!confirmed && disables(input, store.current)) {
      confirming.value = true
      return
    }
    saving.value = true
    problem.value = undefined
    try {
      await write(input, confirmed)
    } catch {
      problem.value = 'failed'
    } finally {
      saving.value = false
    }
  }

  onMounted(load)

  return { draft, actions, problem, saving, confirming, saved, load, save }
}
