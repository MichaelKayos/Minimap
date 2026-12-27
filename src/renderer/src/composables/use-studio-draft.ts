import { STUDIO_PAGE } from '../frame/studio-layout'
import { ref, watch, type ShallowRef } from 'vue'
import type { CommentDraft } from '../../../shared/browser'
import { useEditingStore } from '../stores/editing'
import { useLeaveGuardsStore } from '../stores/leave-guards'
import { useDialogsStore } from '../stores/dialogs'
import { m } from './use-i18n'

async function askAfterFailure(leaving: boolean) {
  const { draftFailure, draftLeave } = m().browser
  let discard = false
  const retry = await useDialogsStore().confirm(
    leaving
      ? {
          ...draftFailure,
          name: 'studio-draft-leave',
          body: draftLeave.body,
          cancel: draftLeave.keep,
          preferCancel: true,
          alternative: {
            label: draftLeave.discard,
            choose: () => {
              discard = true
            }
          }
        }
      : draftFailure
  )
  return retry ? 'retry' : discard ? 'discard' : 'cancel'
}

/** Beim Verwerfen bleibt der Editor bis zur Bestätigung offen. Änderungen der Tabs
 * warten darauf, damit sie den alten Entwurf nicht wieder in die App-Daten schreiben. */
export function createDraftPersistence(
  draft: ShallowRef<CommentDraft | null>,
  save: (draft: CommentDraft | null) => Promise<boolean>
) {
  const unsaved = ref(false)
  let generation = 0
  let removing: Promise<boolean> | undefined

  async function persist(): Promise<boolean> {
    const current = ++generation
    if (removing) await removing
    if (current !== generation) return false
    const saved = await save(draft.value).catch(() => false)
    if (current === generation) unsaved.value = !saved && !!draft.value
    return saved && current === generation
  }

  async function discardDraft(): Promise<boolean> {
    const current = draft.value
    if (!current || removing) return false
    generation++
    const pending = save(null).catch(() => false)
    removing = pending
    const saved = await pending
    if (removing !== pending) return false
    removing = undefined
    if (!saved || draft.value !== current) return false
    draft.value = null
    unsaved.value = false
    return true
  }

  function resetPersistence(): void {
    generation++
    removing = undefined
    unsaved.value = false
  }

  /** Erst die bestätigte Fassung darf den Tab verlassen. Bei späterer Eingabe erneut sichern. */
  async function protectDraft(leaving = false): Promise<boolean> {
    while (draft.value) {
      const current = draft.value
      const saved = await persist()
      if (!draft.value) return false
      if (current !== draft.value) continue
      if (saved) return true
      const decision = await askAfterFailure(leaving)
      if (decision !== 'retry') return decision === 'discard' && current === draft.value
    }
    return true
  }

  /** Auch bei verborgenem Studio aktiv. Nichts löschen: Erst beim tatsächlichen
   * Fensterende fällt die ungesicherte Fassung weg. Jede Eingabe widerruft
   * eine Zustimmung, auch während andere Fenster oder Shells noch fragen. */
  function followDraft(inStudio: () => boolean) {
    let revoke: (() => void) | undefined
    const protects = () => !!draft.value && inStudio()
    return [
      useEditingStore().addLeaveCheck(async (invalidate, acknowledge) => {
        revoke = undefined
        if (draft.value) {
          acknowledge()
          if (!(await protectDraft(true))) return false
        }
        revoke = invalidate
        return true
      }),
      watch(
        draft,
        () => {
          revoke?.()
          revoke = undefined
        },
        { flush: 'sync' }
      ),
      useLeaveGuardsStore().guardPage(
        (next) => (protects() && next.kind !== STUDIO_PAGE ? protectDraft() : undefined),
        protects
      )
    ]
  }

  return { unsaved, persist, protectDraft, discardDraft, resetPersistence, followDraft }
}
