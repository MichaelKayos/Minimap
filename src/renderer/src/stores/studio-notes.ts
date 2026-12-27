import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { canonicalRoute } from '../../../shared/browser-marking'
import type { NoteWriteResult } from '../../../shared/contract/studio-notes'
import type { StudioWriteReason } from '../../../shared/studio/model'
import { STUDIO_ID_RANDOM_BYTES, studioId } from '../../../shared/studio/ids'
import {
  commentOf,
  displayNumbers,
  emptyNotes,
  type NoteEntry,
  type NoteReview,
  type NotesSnapshot
} from '../../../shared/studio/note'
import type { NoteDraftFields } from '../../../shared/studio/note-schema'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import type { StoredTab } from '../../../shared/browser'
import { noteOrigin, storedTab } from '../browser/tabs'
import { useStudioStore } from './studio'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { notesPlacement } from '../frame/studio-layout'
import {
  defaultFilter,
  requestTarget,
  openCount,
  replacedFromOutside,
  visibleNotes,
  type NotesFilter,
  type OwnWrite
} from '../studio/notes'
import { useBrowserMarkingStore, type CommentRequest } from './browser-marking'
import { useBrowserTabsStore } from './browser-tabs'
import { useDialogsStore } from './dialogs'
import { useDrawerStore } from './drawer'
import { useSidebarStore } from './sidebar'
import { useViewStore } from './view'

type Editable = Extract<NoteEntry, { kind: 'editable' }>

/** Was über dem Entwurf steht, wenn Speichern abgelehnt wurde (Clickdummy C10). */
type NoteConflict = { kind: 'changed'; version: string; revision: number; comment: string } | { kind: 'gone' }

/** Eine neue ID je Entwurf, nicht je Klick (S7): Ein zweiter Klick bekommt `exists`. */
const newId = (): string => studioId('an', Date.now(), crypto.getRandomValues(new Uint8Array(STUDIO_ID_RANDOM_BYTES)))

/**
 * Die Rückmeldungen des Studios (design-studio/15): der Stand im Ordner des
 * Fensters, Filter, Auswahl für den Auftrag (`selection`, Ticket 17/18), der
 * Entwurf im Editor und wo die Spalte steht (N6). Der Entwurf liegt in
 * `browser-tabs` und damit in den App-Daten (Q18); er bleibt bei jeder Ablehnung.
 */
export const useStudioNotesStore = defineStore('studio-notes', () => {
  const tabs = useBrowserTabsStore()
  const snapshot = shallowRef<NotesSnapshot>(emptyNotes())
  const filter = ref<NotesFilter>(defaultFilter())
  const checked = ref<string[]>([])
  /** Die Rückmeldung, die der Editor gerade zeigt; im Entwurf steht sie in `draft.note`. */
  const conflict = shallowRef<NoteConflict>()
  /** Warum das letzte Speichern oder Löschen nicht ging, als Wort (`locked`: „Gesperrt“). */
  const problem = ref<StudioWriteReason>()
  const saving = ref(false)
  const discardFailed = ref(false)
  /** Was die App zuletzt selbst geschrieben hat; erkennt eigene Stände und von außen ersetzte. */
  const ownWrites = shallowRef<ReadonlyMap<string, OwnWrite>>(new Map())
  /** Die eben gespeicherte Rückmeldung, kurz hervorgehoben. */
  const saved = ref<string>()
  /** Der Reiter der rechten Leiste, wenn die Spalte dort steht (N6); „Prototypen“ nur am Designsystem (design-systems/07). */
  const sidebarTab = ref<'chat' | 'notes' | 'prototypes'>('chat')
  /** Die Spalte ist zugeklappt (Knopf „Rückmeldungen (n)“ öffnet sie wieder). */
  const columnClosed = ref(false)
  /** Die Rückmeldung, deren Marker zuletzt geklickt wurde. */
  const current = ref<string>()

  const notes = computed(() => snapshot.value.notes)
  const problems = computed(() => snapshot.value.problems)
  const numbers = computed(() => displayNumbers(notes.value))
  const editable = computed(() => notes.value.filter((note): note is Editable => note.kind === 'editable'))
  const place = computed(() => {
    const tab = tabs.active?.chat ? undefined : tabs.active
    // Die Adresse des Gastes; bis er sie meldet, die der Quelle.
    const url = tab?.guest?.url || (tab?.source?.kind === 'url' ? `${tab.source.origin}${tab.source.route}` : undefined)
    return { prototypeId: tab?.prototypeId, route: url ? canonicalRoute(url) : undefined }
  })
  const visible = computed(() => visibleNotes(notes.value, filter.value, place.value, numbers.value))
  const count = computed(() => openCount(notes.value, place.value.prototypeId))
  /** Die gewählten Rückmeldungen für den Auftrag, in der Reihenfolge der Wahl; nur, was es noch gibt. */
  const selection = computed(() => checked.value.filter((id) => editable.value.some((note) => note.id === id)))
  const hiddenSelected = computed(
    () => selection.value.filter((id) => !visible.value.some((note) => note.id === id)).length
  )
  const replaced = computed(
    () =>
      new Set(
        editable.value.filter((note) => replacedFromOutside(ownWrites.value.get(note.id), note)).map((note) => note.id)
      )
  )
  const draft = computed(() => tabs.draft)
  const draftNote = computed(() => tabs.draft?.note)

  /** Wo die Rückmeldungen stehen: Spalte neben der Seite oder Reiter der rechten Leiste (N6). */
  const placement = computed(() => {
    const sidebar = useSidebarStore()
    const drawer = useDrawerStore()
    if (drawer.narrow) return 'sidebar'
    return notesPlacement({
      windowWidth: sidebar.windowWidth,
      leftWidth: sidebar.collapsed ? 0 : sidebar.shown,
      rightWidth: sidebar.right.shown,
      rightOpen: drawer.rightExpanded
    })
  })
  const inSidebar = computed(() => useViewStore().page === 'studio' && placement.value === 'sidebar')
  /** Im Studio bei wenig Platz zeigt die rechte Leiste den Reiter „Rückmeldungen“ statt ihres Inhalts (design-studio/15, N6). */
  const notesInSidebar = computed(() => inSidebar.value && sidebarTab.value === 'notes')

  function apply(next: NotesSnapshot): void {
    if (next.revision > snapshot.value.revision) snapshot.value = next
  }

  const find = (id: string | undefined): Editable | undefined => editable.value.find((note) => note.id === id)

  function remember(
    id: string,
    written: { version: string; revision: number },
    comment: string,
    review: NoteReview
  ): void {
    ownWrites.value = new Map(ownWrites.value).set(id, { ...written, comment, review })
  }

  function failed(operation: string) {
    return (error: unknown): undefined => {
      reportError(`Rückmeldungen: ${operation}`, error)
      problem.value = 'failed'
      return undefined
    }
  }

  /** Ein neuer Entwurf beginnt: Text leer, Widerspruch und Grund weg, die Spalte sichtbar. */
  function begin(fields: NoteDraftFields, text: string, origin: StoredTab): void {
    if (tabs.draft?.note) return show()
    conflict.value = undefined
    discardFailed.value = false
    problem.value = undefined
    show()
    tabs.setDraft(text, fields, origin)
  }

  const routeOf = (url: string | undefined): string => (url ? canonicalRoute(url) : '/')

  /**
   * „Kommentar hinzufügen“ aus der Modusleiste (design-studio/13, 14). Steht schon
   * ein Entwurf, bleibt er mit Text und Aufnahme (S2): Die neue Markierung zählt
   * nicht, die Spalte zeigt den offenen Entwurf. Mehrere Ziele wählt die Auswahl.
   */
  function fromRequest(request: CommentRequest): void {
    const tab = tabs.tabs.find((one) => one.id === request.tabId)
    // Chat-Auswahlen und ihre Aufnahmen gehören allein dem Chatentwurf.
    if (tab?.chat) return
    const page = useBrowserMarkingStore().seen
    if (tabs.draft?.note) {
      show()
      return unused(request)
    }
    const origin = storedTab(tab)
    if (!tab?.prototypeId || !origin || page?.tabId !== tab.id) return unused(request)
    const { route = routeOf(tab.guest?.url), ...target } = requestTarget(request, page.scroll?.y ?? 0)
    begin({ id: newId(), prototype: tab.prototypeId, route, viewport: page.viewport, ...target }, '', origin)
  }

  /** Rückmeldungen gehören zu einem Prototyp; die Aufnahme eines Bereichs bliebe sonst liegen. */
  function unused(request: CommentRequest): void {
    if (request.kind === 'area') api.browser.discardCapture({ captureId: request.capture.captureId })
  }

  /** „Bearbeiten“: der Entwurf übernimmt Text, Ziel und den gelesenen Stand. */
  function edit(id: string): void {
    const note = find(id)
    if (!note) return
    const { kind: _kind, file: _file, version, revision, comment, ...rest } = note
    const matching = tabs.tabs.find((tab) => !tab.check && tab.prototypeId === note.prototype)
    const source = useStudioStore().sourceOf(note.prototype) ?? matching?.source
    const origin = source && noteOrigin(note, source)
    if (!origin) {
      useNoticesStore().show({
        kind: 'window',
        tone: 'error',
        text: m().browser.draftUnavailable,
        ttl: NOTICE_TTL.window
      })
      return
    }
    begin({ ...rest, editing: true, baseVersion: version, baseRevision: revision }, comment, origin)
  }

  function setText(text: string): void {
    if (tabs.draft && !saving.value) tabs.setDraft(text)
  }

  /** Erst nach bestätigtem Verwerfen gehört die Aufnahme keinem Entwurf mehr. */
  async function cancel(): Promise<void> {
    if (!tabs.draft || saving.value) return
    const captureId = tabs.draft.note?.captureId
    saving.value = true
    try {
      discardFailed.value = !(await tabs.discardDraft())
      if (discardFailed.value) return
      conflict.value = undefined
      problem.value = undefined
      if (captureId) api.browser.discardCapture({ captureId })
    } finally {
      saving.value = false
    }
  }

  function close(): void {
    conflict.value = undefined
    discardFailed.value = false
    problem.value = undefined
    tabs.setDraft(null)
  }

  /** Ein Ergebnis eines Schreibwegs: gespeichert schließt den Entwurf, jede Ablehnung lässt ihn stehen. */
  function settle(id: string, result: NoteWriteResult | undefined, comment: string, review: NoteReview): boolean {
    if (!result) return false
    if ('ok' in result) {
      remember(id, result, comment, review)
      saved.value = id
      return true
    }
    if ('current' in result) conflict.value = { kind: 'changed', ...result.current }
    else if (result.reason === 'gone') conflict.value = { kind: 'gone' }
    else problem.value = result.reason
    return false
  }

  /** Speichern: neu mit `createExclusive`, sonst gegen den gelesenen Stand. Der Entwurf bleibt bei jeder Ablehnung. */
  async function save(): Promise<void> {
    const current = tabs.draft
    const fields = current?.note
    const comment = current ? commentOf(current.text) : undefined
    if (!fields || comment === undefined || saving.value) return
    saving.value = true
    discardFailed.value = false
    problem.value = undefined
    try {
      const result = await send(fields, comment)
      if (settle(fields.id, result, comment, fields.review ?? 'open')) {
        // Die Aufnahme gehört jetzt zur Rückmeldung und bleibt lokal (S5); markiert wird nicht mehr.
        close()
        if (tabs.mode !== 'browse') tabs.setMode('browse')
      }
    } finally {
      saving.value = false
    }
  }

  /** Ändern gegen den gelesenen Stand, sonst neu anlegen mit der ID des Entwurfs. */
  function send(fields: NoteDraftFields, comment: string) {
    const { id, baseVersion } = fields
    if (fields.editing && baseVersion)
      return api.studioNotes.change({ id, version: baseVersion, comment }).catch(failed('Speichern'))
    return api.studioNotes.create({ ...createInput(fields), comment }).catch(failed('Anlegen'))
  }

  /** Mit der Aufnahme eines Bereichs: Der Hauptprozess ordnet sie in den App-Daten zu, nie in der Datei (design-studio/14). */
  function createInput(fields: NoteDraftFields) {
    const { id, prototype, route, viewport, targets, area, pageKeys, captureId } = fields
    return { id, prototype, route, viewport, targets, area, pageKeys, captureId }
  }

  /** „Aktuellen Stand laden“: Text und Stand aus der Datei, der eigene Text geht. */
  function loadCurrent(): void {
    const now = conflict.value
    const fields = tabs.draft?.note
    if (saving.value || now?.kind !== 'changed' || !fields) return
    conflict.value = undefined
    tabs.setDraft(now.comment, { ...fields, baseVersion: now.version, baseRevision: now.revision })
  }

  /** „Als neue Rückmeldung speichern“: neue ID, dasselbe Ziel; der Entwurf geht nicht verloren. */
  async function saveAsNew(): Promise<void> {
    const current = tabs.draft
    if (saving.value || !current?.note) return
    const { editing: _e, baseVersion: _v, baseRevision: _r, createdAt: _c, review: _w, ...rest } = current.note
    conflict.value = undefined
    tabs.setDraft(current.text, { ...rest, id: newId() })
    await save()
  }

  /** „Wiederherstellen“: dieselbe ID, nur wenn die Datei fehlt (`expect: 'absent'`), mit der nächsten Revision. */
  async function restore(): Promise<void> {
    const current = tabs.draft
    const fields = current?.note
    const comment = current ? commentOf(current.text) : undefined
    if (saving.value || !fields?.createdAt || comment === undefined) return
    const { id, prototype, createdAt, route, viewport, targets, area, pageKeys } = fields
    const review = fields.review ?? 'open'
    const revision = (fields.baseRevision ?? 0) + 1
    const note = { id, prototype, createdAt, revision, route, viewport, review, targets, area, pageKeys, comment }
    conflict.value = undefined
    saving.value = true
    try {
      const result = await api.studioNotes.restore(note).catch(failed('Wiederherstellen'))
      if (settle(id, result, comment, review)) close()
    } finally {
      saving.value = false
    }
  }

  /** Erledigen, wieder öffnen oder „Zur Prüfung“: gegen den gelesenen Stand. */
  async function setReview(id: string, review: NoteReview): Promise<void> {
    const note = find(id)
    if (!note) return
    problem.value = undefined
    const result = await api.studioNotes.change({ id, version: note.version, review }).catch(failed('Status'))
    if (settle(id, result, note.comment, review) && result && 'ok' in result) rebase(id, note.version, result)
  }

  /** Der eigene Status ändert den Text nicht: Ein Entwurf auf dem alten Stand gilt für den neuen. */
  function rebase(id: string, from: string, written: { version: string; revision: number }): void {
    const current = tabs.draft
    const fields = current?.note
    if (!current || fields?.id !== id || fields.baseVersion !== from) return
    tabs.setDraft(current.text, { ...fields, baseVersion: written.version, baseRevision: written.revision })
  }

  /** „Meine Fassung wiederherstellen“: der eigene Stand als neue Revision gegen den aktuellen. */
  async function restoreMine(id: string): Promise<void> {
    const note = find(id)
    const own = ownWrites.value.get(id)
    if (!note || !own) return
    const result = await api.studioNotes
      .change({ id, version: note.version, comment: own.comment, review: own.review })
      .catch(failed('Wiederherstellen'))
    settle(id, result, own.comment, own.review)
  }

  /** Der gelesene Stand: im Entwurf der, den der Editor zeigt, sonst der der Liste. */
  function readVersion(note: Editable): string {
    const fields = tabs.draft?.note
    return (fields?.id === note.id && fields.editing && fields.baseVersion) || note.version
  }

  /**
   * Löschen nach Rückfrage, nur gegen den gelesenen Stand; sonst bleibt die Datei.
   * Danach ist der Entwurf der Rückmeldung zu.
   */
  async function remove(id: string): Promise<void> {
    const note = find(id)
    if (!note) return
    const words = m().studio.notes.remove
    const no = numbers.value.get(id) ?? ''
    const confirmed = await useDialogsStore().confirm({
      title: words.title(no),
      action: words.action,
      destructive: true
    })
    if (!confirmed) return
    problem.value = undefined
    const result = await api.studioNotes.remove({ id, version: readVersion(note) }).catch(failed('Löschen'))
    if (result) removed(id, result)
  }

  function removed(id: string, result: NoteWriteResult): void {
    if (!('ok' in result)) {
      problem.value = 'current' in result ? 'changed' : result.reason
      return
    }
    checked.value = checked.value.filter((one) => one !== id)
    if (tabs.draft?.note?.id === id) close()
  }

  function toggle(id: string): void {
    if (!id) return
    checked.value = checked.value.includes(id) ? checked.value.filter((one) => one !== id) : [...checked.value, id]
  }

  function setFilter(next: Partial<NotesFilter>): void {
    filter.value = { ...filter.value, ...next }
  }

  /** Ein Marker auf der Seite zeigt seine Rückmeldung in der Spalte. */
  function reveal(id: string): void {
    show()
    const note = find(id)
    if (note && !visible.value.some((one) => one.id === id)) setFilter({ scope: 'all', status: 'all', query: '' })
    current.value = id
  }

  /** Spalte oder Reiter „Rückmeldungen“ zeigen; im schmalen Fenster die rechte Schublade öffnen. */
  function show(): void {
    columnClosed.value = false
    if (!inSidebar.value) return
    sidebarTab.value = 'notes'
    useDrawerStore().revealRight()
  }

  const follow = followOnce(() => {
    snapshot.value = emptyNotes()
    const stop = api.studioNotes.onSnapshot(apply)
    api.studioNotes.show().catch((error: unknown) => reportError('Rückmeldungen zeigen', error))
    // „Kommentar hinzufügen“ (design-studio/13, 14): jede neue Anfrage öffnet einen Entwurf.
    const marking = useBrowserMarkingStore()
    const stopRequests = watch(
      () => marking.commentRequest,
      (request) => {
        if (request) fromRequest(request)
      }
    )
    return [stop, stopRequests]
  })

  return {
    snapshot,
    notes,
    problems,
    numbers,
    filter,
    visible,
    count,
    place,
    checked,
    selection,
    hiddenSelected,
    replaced,
    ownWrites,
    draft,
    draftNote,
    conflict,
    problem,
    saving,
    discardFailed,
    saved,
    placement,
    inSidebar,
    notesInSidebar,
    sidebarTab,
    columnClosed,
    current,
    follow,
    edit,
    setText,
    cancel,
    save,
    loadCurrent,
    saveAsNew,
    restore,
    setReview,
    restoreMine,
    remove,
    toggle,
    setFilter,
    reveal,
    show,
    find
  }
})
