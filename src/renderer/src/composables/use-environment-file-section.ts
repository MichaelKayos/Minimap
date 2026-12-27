/**
 * Der Ablauf des Abschnitts „Ordner“ der Einstellungen (ADR 0038): beobachten, solange er zu sehen ist, den Entwurf
 * dem gelesenen Stand nachführen, solange nichts geändert ist, und vor jedem Schreiben den Diff zeigen. Was der
 * Abschnitt zeigt, entscheidet `environment-file/environment-file-view.ts`.
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type {
  EnvironmentFields,
  EnvironmentFileState,
  EnvironmentWriteReason
} from '../../../shared/environment-file/model'
import type { DiffView } from '../../../shared/git/diff-lines'
import {
  changed,
  draftOf,
  fieldsOf,
  shownFields,
  type EnvironmentDraft
} from '../environment-file/environment-file-view'
import { useEnvironmentFileStore } from '../stores/environment-file'

/** Der offene Diff: was geschrieben würde und gegen welchen Stand. */
interface Asking {
  view: DiffView
  fields: EnvironmentFields
  version: string | null
}

const versionOf = (state: EnvironmentFileState | undefined): string | null =>
  state && state.state !== 'missing' ? state.version : null

export function useEnvironmentFileSection() {
  const store = useEnvironmentFileStore()
  onBeforeUnmount(store.watch())

  const fields = computed(() => shownFields(store.state))
  const draft = ref<EnvironmentDraft>(draftOf(fields.value))
  // Der Stand, auf dem der Entwurf beruht: Gespeichert wird gegen ihn, nicht gegen einen neueren.
  const base = ref<string | null>(versionOf(store.state))
  const dirty = computed(() => changed(draft.value, fields.value))
  const asking = shallowRef<Asking | undefined>()
  const busy = ref(false)
  const refusal = ref<EnvironmentWriteReason | undefined>()

  // Ein neuer Stand von außen ersetzt den Entwurf nur, solange der Nutzer nichts geändert hat, oder wenn er
  // schon dem Entwurf entspricht (nach dem eigenen Speichern). Sonst bleibt der Entwurf auf seinem alten Stand.
  watch(
    () => store.state,
    (next, previous) => {
      const now = shownFields(next)
      if (changed(draft.value, shownFields(previous)) && changed(draft.value, now)) return
      draft.value = draftOf(now)
      base.value = versionOf(next)
    }
  )

  async function ask(next: EnvironmentFields, against: string | null): Promise<void> {
    refusal.value = undefined
    const result = await store.preview({ fields: next, version: against })
    if (!result) return
    if ('reason' in result) refusal.value = result.reason
    else asking.value = { view: result.diff, fields: next, version: against }
  }

  /** „Anlegen …“: die Felder aus dem Ordner, dann der Diff. */
  async function create(): Promise<void> {
    const proposal = await store.proposal()
    if (proposal && 'reason' in proposal) refusal.value = proposal.reason
    else if (proposal) await ask(proposal, null)
  }

  /** „Speichern …“: der Entwurf gegen den gelesenen Stand, dann der Diff. */
  const save = (): Promise<void> => ask(fieldsOf(draft.value), base.value)

  function discard(): void {
    draft.value = draftOf(fields.value)
    base.value = versionOf(store.state)
    refusal.value = undefined
  }

  async function confirm(): Promise<void> {
    const open = asking.value
    if (!open || busy.value) return
    busy.value = true
    const result = await store.save({ fields: open.fields, version: open.version })
    busy.value = false
    asking.value = undefined
    if (result && 'reason' in result) refusal.value = result.reason
  }

  const close = (): void => {
    asking.value = undefined
  }

  return {
    state: computed(() => store.state),
    draft,
    dirty,
    asking,
    busy,
    refusal,
    create,
    save,
    discard,
    confirm,
    close
  }
}
