/**
 * Der Stand einer Datei im Editor der Vorschau: der Text, an dem der Nutzer
 * arbeitet, und der Stand der Datei, von dem er ausging. Daraus folgt, was bei
 * einer Änderung von außen geschieht und wann ungespeicherte Änderungen da sind.
 * Reine Logik ohne Oberfläche.
 */
import { computed, ref, shallowRef } from 'vue'
import { toLf } from '../../../shared/text-shape'
import type { FilePreview, FileSaveResult } from '../../../shared/explorer'

type TextPreview = Extract<FilePreview, { kind: 'text' }>

/** Bearbeitbar ist, was die Vorschau ganz als Text erkennt. */
const isEditable = (preview: FilePreview | undefined): preview is TextPreview =>
  preview?.kind === 'text' && !preview.readOnly && !preview.truncated && !preview.markdownMode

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

interface MergeChoice {
  text: string
  mine: string
  hash: string
}

interface EditModelOptions {
  path: string
  save(path: string, text: string, expectedHash: string | null, overwrite: boolean): Promise<FileSaveResult>
  /** Die Datei ist nicht mehr, wie sie geladen wurde. `true`: Trotzdem überschreiben. */
  confirmOverwrite(): Promise<boolean>
  /** Die Ansicht soll diesen Stand der Datei zeigen. */
  show(preview: FilePreview): void
  /**
   * Eine neue Datei aus „Hinzufügen“ (native-agent-sessions/57): Solange `startsEmpty` gilt, beginnt eine fehlende Datei
   * als leerer Editor (`startNew`); `found` meldet, dass es sie gibt (gespeichert oder von außen), danach zeigt ein
   * späteres Löschen „fehlt“.
   */
  newFile?: { startsEmpty(): boolean; found(): void }
}

/**
 * Was eine neue, noch fehlende Datei zeigt: leeren Text, bis sie gespeichert ist. Der Stand auf der Platte (`hash`
 * `null`) steht im Editor (`startNew`); die erste Fassung für den Vergleich ist die erste gespeicherte.
 */
const blank: FilePreview = { kind: 'text', text: '', truncated: false, hash: '' }
const isMissing = (preview: FilePreview) => preview.kind === 'unavailable' && preview.reason === 'missing'

export function createEditModel(options: EditModelOptions) {
  const base = shallowRef<Base>()
  /** Der Text im Editor, mit LF. */
  const draft = ref('')
  const notice = ref<Notice>()
  /** Der Grund, warum das Speichern scheiterte. */
  const failure = ref('')
  const saving = ref(false)
  const historyFailed = ref(false)
  /** Der jüngste Stand, den die Datei meldete, auch wenn die Ansicht ihn nicht zeigt. */
  const latest = shallowRef<FilePreview>()
  /** Ein Stand kam, während gespeichert wurde. Er gilt erst danach. */
  let deferred = false
  let chain: Promise<unknown> = Promise.resolve()

  /** Die Datei ist bearbeitbar und der Editor zeigt sie. */
  const editing = computed(() => base.value !== undefined)
  const dirty = computed(() => !!base.value && (base.value.text === undefined || draft.value !== base.value.text))
  /** Eine neue Datei (`startNew`) entsteht auch leer: Ohne Stand auf der Platte gibt es auch unverändert zu speichern. */
  const needsSave = computed(() => dirty.value || (base.value?.hash === null && base.value.text !== undefined))

  /** Nimmt einen Stand der Datei auf, wie ihn die Vorschau meldet. */
  function accept(preview: FilePreview): void {
    if (!keptEmpty(preview)) acceptState(preview)
  }

  /** Eine neue Datei (`newFile`) bleibt leer, solange sie fehlt; `true`: Der Stand ist damit erledigt. */
  function keptEmpty(preview: FilePreview): boolean {
    const { newFile } = options
    if (!newFile?.startsEmpty()) return false
    if (!isMissing(preview)) {
      newFile.found()
      return false
    }
    if (!startNew()) return false
    options.show(blank)
    return true
  }

  function acceptState(preview: FilePreview): void {
    latest.value = preview
    // Beim Speichern ändert sich der Stand der Datei selbst. Erst danach lässt
    // sich sagen, ob ein Stand von außen kommt.
    if (saving.value) {
      deferred = true
      return
    }
    const current = base.value
    if (isEditable(preview)) {
      const text = toLf(preview.text)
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
    notice.value = isMissing(preview) ? 'missing' : 'unreadable'
  }

  /**
   * Eine neue Datei, die noch fehlt (native-agent-sessions/57): leer und bearbeitbar, erwartet beim Speichern weiter
   * keine Datei (`hash` `null`), überschreibt also keine, die inzwischen entstand. Speichern legt sie auch unverändert
   * (leer) an. `false`: Der Editor kennt schon einen Stand der Datei oder hält Änderungen an einer gelöschten; dann
   * gilt `accept`.
   */
  function startNew(): boolean {
    const current = base.value
    if (current) return current.hash === null && current.text !== undefined
    if (dirty.value) return false
    base.value = { text: '', hash: null }
    draft.value = ''
    notice.value = undefined
    failure.value = ''
    return true
  }

  /** „Neu laden“: Der Stand der Datei gilt, eigene Änderungen gehen. */
  function reload(): void {
    if (!latest.value) return
    base.value = undefined
    notice.value = undefined
    acceptState(latest.value)
  }

  /** „Meine Fassung behalten“: Der Text im Editor bleibt, die Datei gilt als bekannt. */
  function keep(): void {
    const wanted = notice.value
    notice.value = undefined
    if (!wanted) return
    if (isEditable(latest.value)) {
      base.value = { text: toLf(latest.value.text), hash: latest.value.hash }
    } else if (wanted === 'missing') {
      base.value = { text: undefined, hash: null }
    } else {
      // Der Stand der Datei ist unbekannt. Beim Speichern fragt die App nach.
      base.value = { text: undefined, hash: base.value?.hash ?? null }
    }
  }

  function canMerge(merge: MergeChoice): boolean {
    const remote = latest.value
    return notice.value === 'changed' && isEditable(remote) && remote.hash === merge.hash && draft.value === merge.mine
  }

  async function write(text: string, hash: string | null, ask: boolean): Promise<FileSaveResult | undefined> {
    const result = await options.save(options.path, text, hash, false)
    if (result.ok || result.reason !== 'changed') return result
    // Ein veralteter Vergleich und die Automatik dürfen nie still überschreiben.
    if (!ask) {
      notice.value = 'changed'
      return undefined
    }
    if (!(await options.confirmOverwrite())) return undefined
    return options.save(options.path, text, hash, true)
  }

  function finishSaving(): void {
    saving.value = false
    if (deferred && latest.value) {
      deferred = false
      acceptState(latest.value)
    }
  }

  async function saveNow(silent: boolean, merge?: MergeChoice): Promise<boolean> {
    if (merge && !canMerge(merge)) return false
    const current = base.value
    if (!current || !needsSave.value) return true
    saving.value = true
    failure.value = ''
    try {
      const text = merge?.text ?? draft.value
      const result = await write(text, merge?.hash ?? current.hash, !silent && !merge)
      if (!result) return false
      if (!result.ok) {
        failure.value = result.message
        return false
      }
      if (merge && draft.value === merge.mine) draft.value = text
      historyFailed.value = result.historyFailed === true
      base.value = { text, hash: result.hash }
      notice.value = undefined
      return true
    } catch (error) {
      failure.value = error instanceof Error ? error.message : String(error)
      return false
    } finally {
      finishSaving()
    }
  }

  /**
   * Speichert den Text. Zwei Aufrufe laufen nacheinander. `true`: Nichts ist mehr
   * ungespeichert. Hat sich die Datei geändert, fragt es nach, außer mit `silent`:
   * Dann gibt es stattdessen den Hinweis.
   */
  function save({ silent = false, merge }: { silent?: boolean; merge?: MergeChoice } = {}): Promise<boolean> {
    const result = chain.then(() => saveNow(silent, merge))
    chain = result.catch(() => undefined)
    return result
  }

  /** Der Editor nimmt einen gesicherten Stand wieder auf, etwa den Entwurf nach dem Neustart (`use-markdown-draft`). */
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
    historyFailed,
    latest,
    base,
    accept,
    startNew,
    reload,
    keep,
    save,
    restore
  }
}
