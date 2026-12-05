/**
 * Der Stand einer Datei im Editor der Vorschau: der Text, an dem der Nutzer
 * arbeitet, und der Stand der Datei, von dem er ausging. Daraus folgt, was bei
 * einer Änderung von außen geschieht und wann ungespeicherte Änderungen da sind.
 * Reine Logik ohne Oberfläche.
 */
import { computed, ref, shallowRef } from 'vue'
import type { FilePreview, SaveResult } from '../../../shared/explorer'

/** Ein Textfeld kennt nur LF. Das Zeilenende der Datei stellt das Speichern wieder her. */
export const normalizeLineEndings = (text: string): string => text.replace(/\r\n?/g, '\n')

type TextPreview = Extract<FilePreview, { kind: 'text' }>

/** Bearbeitbar ist, was die Vorschau ganz als Text erkennt. */
export const isEditable = (preview: FilePreview | undefined): preview is TextPreview =>
  preview?.kind === 'text' && !preview.truncated

/**
 * Was sich außerhalb geändert hat, während es ungespeicherte Änderungen gibt.
 * `changed`: anderer Text. `missing`: gelöscht oder umbenannt. `unreadable`: kein
 * bearbeitbarer Text mehr, etwa zu groß oder nicht in UTF-8.
 */
export type Notice = 'changed' | 'missing' | 'unreadable'

/**
 * Der Stand der Datei, von dem der Editor ausgeht. `text` fehlt, wenn es keinen
 * gibt, der sich vergleichen ließe: Dann gilt der Editor immer als geändert.
 * `hash` ist der erwartete Stand beim Speichern, `null`: Die Datei sollte fehlen.
 */
interface Base {
  text: string | undefined
  hash: string | null
}

export interface EditModelOptions {
  path: string
  save(
    path: string,
    text: string,
    expectedHash: string | null,
    overwrite: boolean
  ): Promise<SaveResult>
  /** Die Datei ist nicht mehr, wie sie geladen wurde. `true`: Trotzdem überschreiben. */
  confirmOverwrite(): Promise<boolean>
  /** Die Ansicht soll diesen Stand der Datei zeigen. */
  show(preview: FilePreview): void
}

export function createEditModel(options: EditModelOptions) {
  const base = shallowRef<Base>()
  /** Der Text im Editor, mit LF. */
  const draft = ref('')
  const notice = ref<Notice>()
  /** Der Grund, warum das Speichern scheiterte. */
  const failure = ref('')
  const saving = ref(false)
  /** Der jüngste Stand, den die Datei meldete, auch wenn die Ansicht ihn nicht zeigt. */
  let latest: FilePreview | undefined
  /** Ein Stand kam, während gespeichert wurde. Er gilt erst danach. */
  let deferred = false
  let chain: Promise<unknown> = Promise.resolve()

  /** Die Datei ist bearbeitbar und der Editor zeigt sie. */
  const editing = computed(() => base.value !== undefined)
  const dirty = computed(
    () => !!base.value && (base.value.text === undefined || draft.value !== base.value.text)
  )

  /** Nimmt einen Stand der Datei auf, wie ihn die Vorschau meldet. */
  function accept(preview: FilePreview): void {
    latest = preview
    // Beim Speichern ändert sich der Stand der Datei selbst. Erst danach lässt
    // sich sagen, ob ein Stand von außen kommt.
    if (saving.value) {
      deferred = true
      return
    }
    const current = base.value
    if (isEditable(preview)) {
      const text = normalizeLineEndings(preview.text)
      if (current && current.hash === preview.hash) {
        // Nichts hat sich geändert, auch nicht nach der eigenen Speicherung.
        notice.value = undefined
        if (current.text === undefined) base.value = { text, hash: preview.hash }
        return
      }
      if (!current || !dirty.value || text === draft.value) {
        // Ohne eigene Änderungen lädt der Editor still nach. Ist die Datei
        // genau das, was im Editor steht, gibt es nichts zu entscheiden.
        base.value = { text, hash: preview.hash }
        draft.value = text
        notice.value = undefined
        failure.value = ''
        options.show(preview)
        return
      }
      notice.value = 'changed'
      return
    }
    if (!dirty.value) {
      base.value = undefined
      notice.value = undefined
      options.show(preview)
      return
    }
    notice.value = preview.kind === 'unavailable' && preview.reason === 'missing' ? 'missing' : 'unreadable'
  }

  /** „Neu laden“: Der Stand der Datei gilt, eigene Änderungen gehen. */
  function reload(): void {
    if (!latest) return
    base.value = undefined
    notice.value = undefined
    accept(latest)
  }

  /** „Meine Fassung behalten“: Der Text im Editor bleibt, die Datei gilt als bekannt. */
  function keep(): void {
    const wanted = notice.value
    notice.value = undefined
    if (!wanted) return
    if (isEditable(latest)) {
      base.value = { text: normalizeLineEndings(latest.text), hash: latest.hash }
    } else if (wanted === 'missing') {
      base.value = { text: undefined, hash: null }
    } else {
      // Der Stand der Datei ist unbekannt. Beim Speichern fragt die App nach.
      base.value = { text: undefined, hash: base.value?.hash ?? null }
    }
  }

  async function saveNow(silent: boolean): Promise<boolean> {
    const current = base.value
    if (!current || !dirty.value) return true
    saving.value = true
    failure.value = ''
    try {
      const text = draft.value
      let result = await options.save(options.path, text, current.hash, false)
      if (!result.ok && result.reason === 'changed') {
        // Von selbst überschreibt die App nichts. Der Nutzer wählt im Hinweis.
        if (silent) {
          notice.value = 'changed'
          return false
        }
        if (!(await options.confirmOverwrite())) return false
        result = await options.save(options.path, text, current.hash, true)
      }
      if (!result.ok) {
        failure.value = result.message
        return false
      }
      base.value = { text, hash: result.hash }
      notice.value = undefined
      return true
    } catch (error) {
      failure.value = error instanceof Error ? error.message : String(error)
      return false
    } finally {
      saving.value = false
      if (deferred && latest) {
        deferred = false
        accept(latest)
      }
    }
  }

  /**
   * Speichert den Text. Zwei Aufrufe laufen nacheinander. `true`: Nichts ist mehr
   * ungespeichert. Hat sich die Datei geändert, fragt es nach, außer mit `silent`:
   * Dann gibt es stattdessen den Hinweis.
   */
  function save({ silent = false } = {}): Promise<boolean> {
    const result = chain.then(() => saveNow(silent))
    chain = result.catch(() => undefined)
    return result
  }

  /** Der Editor nimmt einen Stand wieder auf, den eine frühere Ansicht derselben Datei hielt. */
  function restore(held: { draft: string; base: Base }): void {
    base.value = held.base
    draft.value = held.draft
  }

  return {
    editing,
    dirty,
    draft,
    notice,
    failure,
    saving,
    base,
    accept,
    reload,
    keep,
    save,
    restore
  }
}

export type EditModel = ReturnType<typeof createEditModel>
