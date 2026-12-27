import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { WorkContextEntry } from '../../../shared/work-contexts/entries'
import type { WorkContext, WorkContextAccess, WorkContextSummary } from '../../../shared/work-contexts/model'
import type { TemplateId } from '../../../shared/work-contexts/templates'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'

type Problem = Exclude<WorkContextAccess<never>, { value: never }>

/**
 * Die Arbeitsstände des Projekts dieses Fensters (M15, Tickets 49 und 50): Liste, geöffneter Stand
 * mit Einträgen und offenen Konflikten und warum zuletzt etwas scheiterte. Eine Änderung aus einem
 * anderen Fenster liest den geöffneten Stand neu; Entwürfe hält `work-context-drafts.ts` getrennt.
 * Navigation und Editor (Ticket 53) zeigen sie.
 */
export const useWorkContextsStore = defineStore('work-contexts', () => {
  const contexts = ref<WorkContextSummary[]>([])
  const current = ref<WorkContext | null>(null)
  /** Der Grund des letzten Fehlschlags; `relink` mit Ursache, wenn der Ordner erst zuzuordnen ist. */
  const problem = ref<Problem | null>(null)
  /** Die Liste ist einmal geladen; vorher gilt jeder Stand als vorhanden (Zurück und Vor, Ticket 53). */
  const loaded = ref(false)
  /** Der zuletzt angefragte Stand: Eine spätere Antwort zu einem anderen ersetzt ihn nicht im Editor. */
  let wanted: string | undefined
  /** Archivierte Stände dieses Projekts, soweit bekannt: Zurück und Vor öffnen sie lesend (P1-10). */
  const archivedIds = ref<string[]>([])
  function knowArchived(ids: readonly string[]) {
    archivedIds.value = [...ids]
  }

  function settle<T>(reply: WorkContextAccess<T>): T | undefined {
    if ('reason' in reply) {
      problem.value = reply
      return undefined
    }
    problem.value = null
    return reply.value
  }
  /** Übernimmt einen bestätigten Stand; ein älterer als der geöffnete ersetzt ihn nicht. */
  function show(context: WorkContext | undefined) {
    if (!context) return undefined
    const open = current.value
    if (!open || open.id !== context.id || open.revision <= context.revision) current.value = context
    const { entries: _entries, conflicts: _conflicts, ...summary } = context
    const at = contexts.value.findIndex(({ id }) => id === context.id)
    const others = archivedIds.value.filter((id) => id !== context.id)
    archivedIds.value = summary.state === 'archived' ? [...others, context.id] : others
    // Archivierte stehen nur im Archiv (Ticket 57), auch wenn der Editor sie zeigt.
    if (summary.state === 'archived') contexts.value = contexts.value.filter(({ id }) => id !== context.id)
    else if (at < 0) contexts.value = [...contexts.value, summary]
    else contexts.value = contexts.value.map((entry, index) => (index === at ? summary : entry))
    return context
  }

  async function load() {
    const listed = settle(await api.workContexts.list())
    if (listed) {
      contexts.value = listed
      loaded.value = true
    }
    return listed
  }
  /** Mit Vorlage kopiert der Bestand ihre Struktur und Rechte in den neuen Stand (Ticket 54). */
  async function create(title: string, entries: WorkContextEntry[] = [], template?: TemplateId) {
    const created = await add(title, entries, template)
    if (created) wanted = created.id
    return show(created)
  }
  /**
   * Legt einen Stand an, ohne den geöffneten Editor zu wechseln (Ticket 59: aus einem Chat); die
   * Liste nimmt ihn auf, offene Stände und ihre Entwürfe bleiben, wie sie sind.
   */
  async function add(title: string, entries: WorkContextEntry[], template?: TemplateId, packageOperation?: string) {
    const operationId = packageOperation ?? crypto.randomUUID()
    const created = settle(
      await api.workContexts.create({
        operationId,
        title,
        entries,
        ...(packageOperation && { purpose: 'package' as const }),
        ...(template && { template })
      })
    )
    if (created && !contexts.value.some(({ id }) => id === created.id)) {
      const { entries: _entries, conflicts: _conflicts, ...summary } = created
      contexts.value = [...contexts.value, summary]
    }
    return created
  }
  /** Öffnet einen Stand; wurde inzwischen ein anderer angefragt (A, B, A), bleibt dessen Antwort außen vor. */
  async function open(id: string) {
    wanted = id
    return reread(id)
  }
  async function reread(id: string) {
    const context = settle(await api.workContexts.read({ id }))
    if (wanted !== undefined && wanted !== id) return context
    return show(context)
  }
  /** Ob es den Stand im Projekt dieses Fensters gibt, auch archiviert; solange die Liste fehlt, ja. */
  const exists = (id: string): boolean =>
    !loaded.value || contexts.value.some((entry) => entry.id === id) || archivedIds.value.includes(id)

  /**
   * Ein anderes Fenster oder ein Agent hat geschrieben: neu lesen, Entwürfe bleiben unberührt. Die
   * Umgebung meldet an und mit ihr wieder ab (`use-environment-followers.ts`, Ticket 53).
   */
  const follow = followOnce(() => [
    api.workContexts.onChanged(({ id, revision }) => {
      if (current.value?.id === id && current.value.revision < revision) void reread(id)
      else if (contexts.value.some((entry) => entry.id === id && entry.revision < revision)) void load()
      // Ein neuer Stand aus einem anderen Fenster: Die Liste nimmt ihn auf.
      else if (loaded.value && !contexts.value.some((entry) => entry.id === id)) void load()
    })
  ])

  return {
    contexts,
    current,
    problem,
    loaded,
    archivedIds,
    knowArchived,
    settle,
    show,
    load,
    create,
    add,
    open,
    exists,
    follow
  }
})
