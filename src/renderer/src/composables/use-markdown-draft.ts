import { computed, onMounted, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { FilePreview } from '../../../shared/explorer'
import type { DraftWrite, StoredDraft } from '../../../shared/markdown-draft'
import type { createEditorSession } from './use-editor-session'
import { useEditingStore } from '../stores/editing'
import { api } from '../app/api'

type Session = ReturnType<typeof createEditorSession>

/**
 * Getrennt von der Speicherautomatik der Projektdatei. Pro Ansicht schreibt nur ein Auftrag zugleich. `settled`: Kam
 * der Entwurf aus einem Feld, dessen Tab hinten stand (app-rahmen/94), wartet das Lesen, bis dessen Sicherung steht;
 * dann gleicht sie dem Entwurf und wird nicht angeboten.
 */
export function useMarkdownDraft(
  path: string,
  session: Session,
  preview: Readonly<Ref<FilePreview | undefined>>,
  settled: Promise<void> = Promise.resolve()
) {
  const { model, guard } = session
  const editing = useEditingStore()
  const offer = shallowRef<StoredDraft>()
  const failure = ref<'unavailable' | 'changed'>()
  const busy = ref(false)
  const readOnly = computed(() => {
    const current = preview.value
    if (!current) return false
    return current.kind === 'text'
      ? !!current.readOnly || current.truncated || !!current.markdownMode
      : current.kind !== 'unavailable' || current.reason !== 'missing'
  })
  const canRestore = computed(
    () => !!preview.value && !readOnly.value && !model.dirty.value && !model.saving.value && !busy.value
  )
  // undefined: Die Sicherung ist noch nicht sicher gelesen. Bis dahin bleibt sie unangetastet.
  let stored: StoredDraft | null | undefined
  let discarded = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let queued = false
  let pending: Promise<unknown> | undefined
  let closingRevision: string | undefined

  function wanted(): DraftWrite['draft'] {
    const base = model.base.value
    if (discarded || !base || !model.dirty.value) return null
    return { text: model.draft.value, baseHash: base.hash, ...(base.text === undefined ? {} : { baseText: base.text }) }
  }

  async function write(draft: DraftWrite['draft']): Promise<boolean> {
    busy.value = true
    const response = await editing
      .writeDraft({ path, draft, expected: stored?.revision ?? null })
      .catch(() => undefined)
    busy.value = false
    if (!response || 'reason' in response) {
      failure.value = response?.reason ?? 'unavailable'
      return false
    }
    failure.value = undefined
    stored = draft && response.revision ? { ...draft, revision: response.revision } : null
    return true
  }

  async function flush(): Promise<void> {
    clearTimeout(timer)
    timer = undefined
    if (stored === undefined || offer.value) return
    if (busy.value) {
      queued = true
      return
    }
    const draft = wanted()
    if (stored?.text === draft?.text && stored?.baseHash === draft?.baseHash) {
      failure.value = undefined
      return
    }
    queued = false
    pending = write(draft)
    if ((await pending) && queued) await flush()
  }

  async function load(): Promise<void> {
    busy.value = true
    await settled
    const response = await api.preview.readMarkdownDraft(path).catch(() => undefined)
    busy.value = false
    if (!response || 'reason' in response) {
      failure.value = 'unavailable'
      return
    }
    failure.value = undefined
    offer.value = undefined
    stored = response.draft
    const current = wanted()
    if (stored && (stored.text !== current?.text || stored.baseHash !== current?.baseHash)) offer.value = stored
    else await flush()
  }

  function restore(): void {
    const saved = offer.value
    if (!saved || !canRestore.value || !preview.value) return
    offer.value = undefined
    model.restore({ draft: saved.text, base: { hash: saved.baseHash, text: saved.baseText } })
    // Der vorhandene Konfliktweg prüft den letzten Stand, auch bei Löschen und Umbenennen.
    model.accept(preview.value)
  }

  async function discardOffer(): Promise<void> {
    if (!offer.value || busy.value) return
    if (await write(null)) {
      offer.value = undefined
      await flush()
    }
  }

  function retry(): void {
    if (stored === undefined || failure.value === 'changed') void load()
    else if (offer.value) void discardOffer()
    else void flush()
  }

  // Das Fenster bleibt bis zur letzten Rückfrage bedienbar. Eine spätere Änderung
  // bekommt sofort eine neue Revision, auf die sich das Verwerfen nicht bezieht.
  guard.draftRevision = async () => {
    const current = wanted()
    if (!current || offer.value) return undefined
    await pending
    await flush()
    if (stored?.text !== current.text || stored.baseHash !== current.baseHash || offer.value) return undefined
    closingRevision = stored.revision
    return closingRevision
  }

  guard.discardDraft = () => {
    discarded = true
    void flush()
  }

  // Erste Änderung und Speichern sofort. Weitere Eingaben bündeln, ohne eine Schreibpause abzuwarten.
  watch([model.draft, model.base], () => {
    if (!model.dirty.value || !stored || closingRevision === stored.revision) void flush()
    else if (timer === undefined)
      timer = setTimeout(() => {
        timer = undefined
        void flush()
      }, 250)
  })
  onMounted(() => {
    pending = load()
  })
  onScopeDispose(() => void flush())

  return { offer, failure, busy, readOnly, canRestore, restore, discardOffer, retry }
}
