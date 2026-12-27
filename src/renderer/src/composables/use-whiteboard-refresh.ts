/** Holt das gespeicherte Whiteboard einer Seite (app-whiteboards/06), ohne Gezeichnetes zu verlieren (`page-file.ts`). */
import type { WhiteboardFile, WhiteboardList, WhiteboardReason } from '../../../shared/whiteboard/saved'
import { api } from '../app/api'
import { useEnvironmentStore } from '../stores/environment'
import { useWhiteboardStore, type Drawing } from '../stores/whiteboard'
import { adopted, fileOf, linked, unreadableOf } from '../whiteboard/page-file'
import type { HeldPage } from './use-whiteboard-page'

const failed = (): { reason: WhiteboardReason } => ({ reason: 'failed' })

/** Keine lesbare Datei gehört zur Seite. `false`: Eine unlesbare könnte es, das Speichern wartet. */
function withoutFile(drawing: Drawing, page: HeldPage, { unreadable: broken }: WhiteboardList): boolean {
  const unreadable = unreadableOf(drawing, page.home.title, broken)
  drawing.loadProblem = unreadable?.reason
  if (unreadable?.blocks) return false
  // Gelöscht: Speichern legt sie neu an, außer sie taucht wieder auf.
  if (drawing.saved) drawing.saved = { ...drawing.saved, missing: true }
  return true
}

/**
 * Die Liste, ergänzt um die Datei, aus der die Zeichnung kam: „Whiteboard öffnen“ erreicht auch Dateien außerhalb des
 * Speicherorts, und eine Zeichnung bleibt in ihrer Datei.
 */
async function withOwn(listed: WhiteboardList, own: WhiteboardFile | undefined): Promise<WhiteboardList> {
  if (!own || [...listed.files, ...listed.unreadable].some(({ path }) => path === own.path)) return listed
  const { path, name } = own
  const opened = await api.whiteboards.open({ path }).catch(failed)
  if (!('reason' in opened)) return { ...listed, files: [opened.file, ...listed.files] }
  if (opened.reason === 'missing') return listed
  return { ...listed, unreadable: [{ path, name, reason: opened.reason }, ...listed.unreadable] }
}

export function useWhiteboardRefresh() {
  const store = useWhiteboardStore()
  const environments = useEnvironmentStore()

  async function load(waiting: Drawing, path: string): Promise<boolean> {
    const stillHere = environments.staysHere()
    const { saved } = waiting
    const opened = await api.whiteboards.open({ path }).catch(failed)
    if (!stillHere()) return false
    const drawing = store.today(waiting)
    // Inzwischen gespeichert oder aus einer anderen Datei geladen: Die Antwort ist überholt.
    if (drawing.saved !== saved) return true
    drawing.loadProblem = 'reason' in opened ? opened.reason : undefined
    if ('reason' in opened) return false
    Object.assign(drawing, adopted(drawing, opened))
    return true
  }

  /** `false`: Ob die Seite eine Datei hat, ist nicht bekannt; der Grund steht an der Zeichnung. */
  return async function refresh(waiting: Drawing, page: HeldPage): Promise<boolean> {
    const stillHere = environments.staysHere()
    const { saved } = waiting
    const atLocation = await api.whiteboards.list().catch(failed)
    const listed = 'reason' in atLocation ? atLocation : await withOwn(atLocation, saved?.file)
    if (!stillHere()) return false
    const drawing = store.today(waiting)
    if (drawing.saved !== saved) return true
    drawing.loadProblem = 'reason' in listed ? listed.reason : undefined
    if ('reason' in listed) return false
    const file = fileOf(drawing, listed.files, page.is)
    if (!file) return withoutFile(drawing, page, listed)
    const next = linked(drawing, file)
    drawing.saved = next.saved
    return next.load ? load(drawing, file.path) : true
  }
}
