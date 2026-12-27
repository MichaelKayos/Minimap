/**
 * Der Zustand einer offenen Canvas in der Oberfläche: zuletzt gelesener Stand,
 * eigener Stand, Speichern, Zusammenführen mit Änderungen von außen und
 * Rückgängig. Je Hälfte eine Instanz.
 */
import { computed, ref, shallowReactive, shallowRef, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import { mergeCanvas } from '../../../shared/canvas/merge'
import { extensionWritable } from '../../../shared/canvas/minimap-extension'
import {
  CANVAS_EDIT_BYTES,
  type CanvasDoc,
  type CanvasNode,
  type CanvasState,
  type CanvasSaveResult,
  type TextLayout
} from '../../../shared/canvas/model'
import { parseCanvas } from '../../../shared/canvas/parse'
import { serializeCanvas } from '../../../shared/canvas/serialize'
import { fileProblemText } from '../../../shared/file-problem'
import { errorText } from '../errors/readable-error'
import { m } from './use-i18n'
import type { CanvasMode, CanvasNotice } from '../canvas/notice'

/** So lange nach der letzten Änderung wird geschrieben. */
const SAVE_DELAY_MS = 500

/** So oft je Speichern zusammenführen und neu versuchen, wenn die Datei sich wieder geändert hat. */
const SAVE_ATTEMPTS = 3

/** So viele eigene Prüfsummen merkt sich die App, um ihren späten Widerhall zu erkennen. */
const OWN_HASHES = 8

/** Was ein Speichern ergab; `notSaved` mit dem Satz für den Hinweis, `missing`: Die Datei ist fort. */
type SendResult =
  | Exclude<CanvasSaveResult, { kind: 'failed' }>
  | { kind: 'notSaved'; missing: boolean; message: string }

interface CanvasDocumentDeps {
  save(text: string, baseHash: string, create: boolean): Promise<CanvasSaveResult>
  setTimer(fn: () => void, ms: number): () => void // für Tests ersetzbar
}

interface CanvasDocument {
  readonly doc: ShallowRef<CanvasDoc | undefined>
  readonly mode: Ref<CanvasMode>
  readonly notice: Ref<CanvasNotice | undefined>
  readonly dirty: Ref<boolean>
  /** Nur im Stand `edit` und solange das Speichern nicht ruht (ungültig, gelöscht); sonst ändert nichts den Stand. */
  readonly canEdit: ComputedRef<boolean>
  receive(state: CanvasState): void // vom Wächter
  apply(change: (doc: CanvasDoc) => CanvasDoc, opts?: { undoGroup?: string }): void
  hold(nodeId: string | undefined): void // Ziehen oder Textfeld offen: Änderungen von außen an diesem Knoten warten
  restoreOverwritten(): void // eigene Werte der überschriebenen Felder zurück, als normaler Schritt
  undo(): void
  redo(): void
  /** Ob es einen Schritt gibt, solange sich etwas ändern lässt. */
  readonly canUndo: ComputedRef<boolean>
  readonly canRedo: ComputedRef<boolean>
  restore(): Promise<void> // nach „gelöscht“: mit create neu anlegen
  flush(): Promise<boolean> // sofort schreiben (Schließen); false = gescheitert
  dispose(): void
}

/** Der zuletzt gelesene oder geschriebene gültige Stand der Datei. */
interface Base {
  doc: CanvasDoc
  layout: TextLayout
  hash: string
  /** `doc` so geschrieben, wie die App es schreiben würde: Vergleich für „geändert“. */
  written: string
}

/** Ein gehaltener Knoten. `old` ist sein Stand in `base` beim Halten, `waiting` heißt: außen hat ihn seither geändert. */
interface Held {
  id: string
  old: CanvasNode | undefined
  waiting: boolean
}

interface Step {
  before: CanvasDoc
  after: CanvasDoc
  group: string | undefined
}

function recordOf(doc: CanvasDoc, id: string): CanvasNode | undefined {
  return doc.nodes.find((n) => n.id === id)
}

/** `doc` mit `node` für `id`; ohne `node` fällt der Knoten samt seinen Kanten weg. */
function withRecord(doc: CanvasDoc, id: string, node: CanvasNode | undefined): CanvasDoc {
  if (!node) {
    return {
      ...doc,
      nodes: doc.nodes.filter((n) => n.id !== id),
      edges: doc.edges.filter((e) => e.fromNode !== id && e.toNode !== id)
    }
  }
  if (!doc.nodes.some((n) => n.id === id)) return { ...doc, nodes: [...doc.nodes, node] }
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === id ? node : n)) }
}

function sameRecord(a: CanvasNode | undefined, b: CanvasNode | undefined): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

export function createCanvasDocument(deps: CanvasDocumentDeps): CanvasDocument {
  const doc = shallowRef<CanvasDoc | undefined>()
  const mode = ref<CanvasMode>('loading')
  const notice = ref<CanvasNotice | undefined>()
  const dirty = ref(false)

  let base: Base | undefined
  let held: Held | undefined
  /** Speichern ruht: Datei ungültig oder gelöscht. Nur lesen steht in `mode`. */
  const halt = ref<'invalid' | 'deleted' | undefined>()
  const canEdit = computed(() => mode.value === 'edit' && !halt.value)
  const undoStack = shallowReactive<Step[]>([])
  const redoStack = shallowReactive<Step[]>([])
  let cancelTimer: (() => void) | undefined
  let disposed = false
  /** Ein `save` ist unterwegs; Stände vom Wächter warten so lange, nur der neueste zählt. */
  let busy = false
  let queued: CanvasState | undefined
  let chain: Promise<unknown> = Promise.resolve()
  /** Eigene Prüfsummen, älteste zuerst, um späten Widerhall zu erkennen. */
  const ownHashes: string[] = []
  /** Prüfsummen, die ein eigenes Schreiben ersetzt hat: Das Vergleichen beim Schreiben hat sie als älter erwiesen. */
  const superseded = new Set<string>()

  /** Was geschrieben würde. Wartet eine Änderung von außen am gehaltenen Knoten, gilt dort die Datei. */
  function outgoing(): CanvasDoc | undefined {
    const mine = doc.value
    if (!mine || !base || !held?.waiting) return mine
    return withRecord(mine, held.id, recordOf(base.doc, held.id))
  }

  function textOf(d: CanvasDoc, layout: TextLayout): string {
    return serializeCanvas({ doc: d, layout })
  }

  function refresh(): void {
    const out = outgoing()
    dirty.value = !!base && !!out && out !== base.doc && textOf(out, base.layout) !== base.written
  }

  function setMine(next: CanvasDoc): void {
    doc.value = next
    refresh()
  }

  function schedule(): void {
    cancelTimer?.()
    cancelTimer = deps.setTimer(() => {
      cancelTimer = undefined
      void writeNow(false)
    }, SAVE_DELAY_MS)
  }

  function stopTimer(): void {
    cancelTimer?.()
    cancelTimer = undefined
  }

  function baseFrom(d: CanvasDoc, layout: TextLayout, hash: string): Base {
    return { doc: d, layout, hash, written: textOf(d, layout) }
  }

  /** Erster brauchbarer Stand, oder warum es keinen gibt. */
  function start(state: CanvasState): void {
    if (state.kind === 'tooLarge' || (state.kind === 'text' && state.text.length > CANVAS_EDIT_BYTES)) {
      mode.value = 'tooLarge'
      return
    }
    if (state.kind === 'unavailable') {
      mode.value = 'unavailable'
      return
    }
    const parsed = parseCanvas(state.text)
    if (!parsed.ok) {
      mode.value = 'invalidAtStart'
      return
    }
    base = baseFrom(parsed.file.doc, parsed.file.layout, state.hash)
    if (held) held.old = recordOf(base.doc, held.id)
    notice.value = undefined
    editMode(parsed.file.doc)
    setMine(parsed.file.doc)
  }

  /** Eine neuere Erweiterung unter `metadata.minimap` bleibt unberührt: nur ansehen (whiteboard-canvas/03). */
  function editMode(d: CanvasDoc): void {
    const writable = extensionWritable(d)
    mode.value = writable ? 'edit' : 'readOnly'
    if (!writable) notice.value = { kind: 'newerFormat' }
    else if (notice.value?.kind === 'newerFormat') notice.value = undefined
  }

  /** Führt einen gültigen Stand von außen mit dem eigenen zusammen; der gehaltene Knoten wartet. */
  function mergeIn(theirs: CanvasDoc, layout: TextLayout, hash: string): void {
    if (!base || !doc.value) return
    let other = theirs
    if (held) {
      const kept = recordOf(base.doc, held.id)
      if (!sameRecord(recordOf(theirs, held.id), kept)) {
        held.waiting = true
        other = withRecord(theirs, held.id, kept)
      }
    }
    const merged = mergeCanvas(base.doc, doc.value, other)
    base = baseFrom(theirs, layout, hash)
    if (merged.conflicts.length > 0)
      notice.value = { kind: 'overwritten', conflicts: merged.conflicts, mine: doc.value }
    setMine(merged.doc)
  }

  /** Ein Stand der Datei, nachdem es schon einen gültigen gab. */
  function update(state: CanvasState): void {
    if (!base) return
    if (state.kind === 'unavailable') {
      halt.value = 'deleted'
      notice.value = { kind: 'deleted' }
      return
    }
    if (state.kind === 'tooLarge' || state.text.length > CANVAS_EDIT_BYTES) {
      // Zu groß geworden: Der letzte Stand bleibt zu sehen, bearbeitet wird nicht mehr.
      mode.value = 'readOnly'
      stopTimer()
      return
    }
    const parsed = state.hash !== base.hash ? parseCanvas(state.text) : undefined
    if (parsed && !parsed.ok) {
      // Etwa halb geschrieben: Ansicht und eigene Änderungen bleiben, Speichern ruht.
      halt.value = 'invalid'
      notice.value = { kind: 'invalid' }
      return
    }
    // Wieder da und gültig: Es geht normal weiter.
    if (halt.value) notice.value = undefined
    halt.value = undefined
    editMode(parsed?.file.doc ?? base.doc)
    if (parsed) mergeIn(parsed.file.doc, parsed.file.layout, state.hash)
    if (dirty.value) schedule()
  }

  function take(state: CanvasState): void {
    if (base) update(state)
    else start(state)
  }

  /**
   * Gelesen, bevor die App schrieb, und erst danach angekommen: ein Stand mit
   * einer Prüfsumme, die ein eigenes Schreiben ersetzt hat, oder der Widerhall
   * eines älteren eigenen Schreibens. Das neueste eigene ist nie veraltet; weicht
   * base davon ab, gilt es wie jeder Stand.
   */
  function stale(state: CanvasState): boolean {
    if (!base || state.kind !== 'text' || state.hash === base.hash) return false
    if (superseded.has(state.hash)) return true
    const own = ownHashes.indexOf(state.hash)
    if (own < 0 || own === ownHashes.length - 1) return false
    ownHashes.splice(0, own + 1)
    return true
  }

  /** Ein Stand vom Wächter. Er meldet der Reihe nach: Ist einer verarbeitet, kommt nichts davor Gelesenes mehr. */
  function fromWatcher(state: CanvasState): void {
    if (stale(state)) return
    superseded.clear()
    ownHashes.length = 0
    take(state)
  }

  function takeQueued(): void {
    const next = queued
    queued = undefined
    if (next) fromWatcher(next)
  }

  /** Schreibt, was geändert ist. Läuft nie zweimal zugleich. */
  function writeNow(create: boolean): Promise<boolean> {
    const run = chain.then(() => cycle(create))
    chain = run.catch(() => undefined)
    return run
  }

  async function cycle(create: boolean): Promise<boolean> {
    for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
      const out = outgoing()
      if (disposed || !base || !out) return false
      const text = textOf(out, base.layout)
      const settled = settledWithoutWrite(base, out, text, create)
      if (settled !== undefined) return settled
      const waiting = held?.waiting ?? false
      const replaced = base.hash
      const result = await send(text, create ? '' : base.hash, create)
      if (disposed) return false

      if (result.kind === 'saved') {
        return wasSaved({ doc: out, layout: base.layout, hash: result.hash, written: text }, replaced, waiting)
      }
      if (result.kind === 'notSaved') return wasNotSaved(result)
      // Die Datei ist inzwischen anders: zusammenführen und gleich noch einmal.
      // Dieser Stand ist eben gelesen, also nie veraltet.
      create = false
      take(result.state)
      takeQueued()
    }
    return false
  }

  /** Schreibt über `deps.save`; solange ist `busy` gesetzt. Ein Fehler dabei kommt als `notSaved`. */
  async function send(text: string, baseHash: string, create: boolean): Promise<SendResult> {
    busy = true
    try {
      const result = await deps.save(text, baseHash, create)
      if (result.kind !== 'failed') return result
      // Der Grund kommt als Daten (reliability/09); hier wird er zum Satz.
      return {
        kind: 'notSaved',
        missing: result.reason === 'missing',
        message: fileProblemText(result, m().failures.file)
      }
    } catch (error) {
      return { kind: 'notSaved', missing: false, message: errorText(error) }
    } finally {
      busy = false
    }
  }

  /**
   * Ob das Schreiben entfällt: `true`, wenn die Datei schon so ist, `false`, wenn das Speichern
   * ruht oder nur gelesen wird. `undefined`: Es wird geschrieben.
   */
  function settledWithoutWrite(current: Base, out: CanvasDoc, text: string, create: boolean): boolean | undefined {
    if (!create && (out === current.doc || text === current.written)) return true
    if (halt.value === 'invalid' || mode.value !== 'edit' || (halt.value === 'deleted' && !create)) return false
    return undefined
  }

  /**
   * Nach einem gelungenen Schreiben ist `written` der neue gelesene Stand. `replaced` (die Prüfsumme
   * davor) und `waiting` (eine Änderung von außen am gehaltenen Knoten) gelten von vor dem Schreiben.
   */
  function wasSaved(written: Base, replaced: string, waiting: boolean): true {
    ownHashes.push(written.hash)
    if (ownHashes.length > OWN_HASHES) ownHashes.shift()
    superseded.add(replaced)
    base = written
    // Ohne wartende Änderung von außen ist der gehaltene Knoten jetzt so in der Datei.
    if (held && !waiting) held.old = recordOf(written.doc, held.id)
    if (halt.value === 'deleted' || notice.value?.kind === 'saveFailed') notice.value = undefined
    halt.value = undefined
    refresh()
    takeQueued()
    return true
  }

  /** Nach einem gescheiterten Schreiben: Die Datei fehlt, oder es gibt einen Hinweis mit dem Grund. */
  function wasNotSaved(result: Extract<SendResult, { kind: 'notSaved' }>): false {
    if (result.missing) {
      halt.value = 'deleted'
      notice.value = { kind: 'deleted' }
    } else {
      notice.value = { kind: 'saveFailed', message: result.message }
    }
    takeQueued()
    return false
  }

  /** Lässt eine wartende Änderung von außen am gehaltenen Knoten jetzt ein. */
  function release(): void {
    if (!held?.waiting || !base || !doc.value) return
    const before = withRecord(base.doc, held.id, held.old)
    const merged = mergeCanvas(before, doc.value, base.doc)
    held.old = recordOf(base.doc, held.id)
    held.waiting = false
    if (merged.conflicts.length > 0)
      notice.value = { kind: 'overwritten', conflicts: merged.conflicts, mine: doc.value }
    setMine(merged.doc)
  }

  /** Schreibt die Felder von `from` in `into` (fehlt eines in `from`, fällt es weg); die Reihenfolge bleibt. */
  function copyFields<T extends Record<string, unknown>>(into: T, from: T, fields: string[]): T {
    const out: Record<string, unknown> = { ...into }
    for (const f of fields) {
      if (f in from) out[f] = from[f]
      else delete out[f]
    }
    return out as T
  }

  function edited(): void {
    if (dirty.value) schedule()
  }

  function apply(change: (doc: CanvasDoc) => CanvasDoc, opts?: { undoGroup?: string }): void {
    const before = doc.value
    if (disposed || !before || !canEdit.value) return
    const after = change(before)
    if (after === before) return
    const group = opts?.undoGroup
    const last = undoStack.at(-1)
    if (group !== undefined && last?.group === group) last.after = after
    else undoStack.push({ before, after, group })
    redoStack.length = 0
    setMine(after)
    edited()
  }

  return {
    doc,
    mode,
    notice,
    dirty,
    canEdit,
    canUndo: computed(() => canEdit.value && undoStack.length > 0),
    canRedo: computed(() => canEdit.value && redoStack.length > 0),

    receive(state) {
      if (disposed) return
      if (busy) {
        queued = state
        return
      }
      fromWatcher(state)
    },

    apply,

    hold(nodeId) {
      if (disposed || held?.id === nodeId) return
      release()
      held = nodeId !== undefined ? { id: nodeId, old: base && recordOf(base.doc, nodeId), waiting: false } : undefined
      refresh()
      edited()
    },

    restoreOverwritten() {
      const current = notice.value
      if (current?.kind !== 'overwritten') return
      notice.value = undefined
      apply((d) => {
        let next = d
        for (const { kind, id, fields } of current.conflicts) {
          if (kind === 'node') {
            const own = current.mine.nodes.find((n) => n.id === id)
            if (!own || !next.nodes.some((n) => n.id === id)) continue
            next = { ...next, nodes: next.nodes.map((n) => (n.id === id ? copyFields(n, own, fields) : n)) }
          } else {
            const own = current.mine.edges.find((e) => e.id === id)
            if (!own || !next.edges.some((e) => e.id === id)) continue
            next = { ...next, edges: next.edges.map((e) => (e.id === id ? copyFields(e, own, fields) : e)) }
          }
        }
        return next
      })
    },

    undo() {
      const step = undoStack.at(-1)
      if (disposed || !step || !doc.value || !canEdit.value) return
      undoStack.pop()
      redoStack.push(step)
      // Eigener Schritt rückwärts, was andere seither geändert haben, bleibt.
      setMine(mergeCanvas(step.after, step.before, doc.value).doc)
      edited()
    },

    redo() {
      const step = redoStack.at(-1)
      if (disposed || !step || !doc.value || !canEdit.value) return
      redoStack.pop()
      undoStack.push({ ...step, group: undefined })
      setMine(mergeCanvas(step.before, step.after, doc.value).doc)
      edited()
    },

    async restore() {
      if (disposed || halt.value !== 'deleted') return
      stopTimer()
      await writeNow(true)
    },

    flush() {
      if (disposed) return Promise.resolve(!dirty.value)
      stopTimer()
      // Beim Schließen soll alles in die Datei, auch was am gehaltenen Knoten wartet.
      release()
      return writeNow(false)
    },

    dispose() {
      disposed = true
      stopTimer()
      queued = undefined
    }
  }
}
