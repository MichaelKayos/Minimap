import type { PaneId } from '../../../shared/pane'
import type { EditGuard } from './edit-guard'

/** Was ein Feld beim Zurückkehren seines Tabs wieder aufnimmt: Entwurf, Stand darunter und das Ende der Sicherung. */
export interface ParkedDraft {
  draft: string
  base: { text: string | undefined; hash: string | null }
  /** Die lokale Sicherung (Markdown) ist geschrieben; erst dann liest das neue Feld sie, ohne sie anzubieten. */
  settled: Promise<void>
}

const ignore = (): void => undefined

interface Parked {
  pane: PaneId
  /** Der Wächter, der unter dem Feld eingetragen bleibt. */
  guard: EditGuard
  /** Der Wächter der abgehängten Ansicht: Modell und Sicherung leben in ihm weiter. */
  origin: EditGuard
  /** Ob ein Tab des Fensters die Datei noch hält: in diesem Feld oder, nach einem Umzug (app-rahmen/94), in einem anderen. */
  held: () => boolean
}

/**
 * Ein Wächter für eine abgehängte Datei: Speichern geht über das Modell der abgehängten Ansicht; danach ist die
 * lokale Sicherung überflüssig, die die Ansicht selbst nicht mehr wegräumt.
 */
function parkedGuard(origin: EditGuard): EditGuard {
  const settle = async (saved: Promise<boolean>): Promise<boolean> => {
    const ok = await saved
    if (ok) origin.discardDraft?.()
    return ok
  }
  return { ...origin, save: () => settle(origin.save()), autoSave: () => settle(origin.autoSave()) }
}

/**
 * Entwürfe in Tabs dahinter (app-rahmen/94, Entscheidung 21): Geht ein Tab nach hinten, hängt sein Feld ab; eine
 * Datei mit Ungespeichertem bleibt je Pfad hier, ihr Wächter unter dem Feld eingetragen (`guards`). So fragen
 * Schließen des Tabs und des Fensters nach ihr wie nach einer montierten, und kehrt der Tab zurück, nimmt das Feld den
 * Entwurf still wieder auf (`take`); zieht die Datei mit einem gespeicherten Workspace in einen neuen Tab um, nimmt ihn
 * deren neues Feld auf. Hält kein Tab die Datei mehr, ist der Eintrag weg.
 */
export function createParkedDrafts(guards: Map<PaneId, EditGuard>) {
  const parked = new Map<string, Parked>()
  /** Montierte Felder je Pfad, die einen Entwurf noch aufnehmen, der erst nach ihnen abhängt (`adopt`). */
  const adopters = new Map<string, (draft: ParkedDraft) => void>()

  /** Der Entwurf des Wächters mit dem Ende seiner lokalen Sicherung. */
  function draftOf(origin: EditGuard): ParkedDraft | undefined {
    const held = origin.snapshot()
    if (!held) return undefined
    const revision = origin.draftRevision?.()
    return { ...held, settled: revision ? revision.then(ignore, ignore) : Promise.resolve() }
  }

  function remove(path: string, entry: Parked): void {
    parked.delete(path)
    if (guards.get(entry.pane) === entry.guard) guards.delete(entry.pane)
  }

  /** Räumt Einträge weg, deren Feld die Datei nicht mehr hält, etwa nach dem Schließen ihres Tabs. */
  function prune(): void {
    for (const [path, entry] of parked) if (!entry.held()) remove(path, entry)
  }

  /**
   * Das Feld hängt ab, die Datei bleibt in einem Tab: Mit Ungespeichertem bleibt ihr Wächter. `true`: gehalten. Steht
   * die Datei schon in einem montierten Feld, etwa nach dem Umzug in einen montierten Tab (app-rahmen/100), nimmt es
   * den Entwurf gleich auf; dann bleibt nichts hier.
   */
  function park(pane: PaneId, origin: EditGuard, held: () => boolean): boolean {
    prune()
    if (!held() || !origin.isDirty() || !origin.snapshot()) return false
    const adopter = adopters.get(origin.path)
    const draft = adopter && draftOf(origin)
    if (adopter && draft) {
      adopter(draft)
      return false
    }
    const guard = parkedGuard(origin)
    parked.set(origin.path, { pane, guard, origin, held })
    guards.set(pane, guard)
    return true
  }

  /** Das Feld der Datei ist wieder da: Es nimmt den Entwurf auf, der Eintrag geht. */
  function take(path: string): ParkedDraft | undefined {
    prune()
    const entry = parked.get(path)
    if (!entry) return undefined
    remove(path, entry)
    return draftOf(entry.origin)
  }

  /**
   * Ein montiertes Feld zeigt die Datei: Hängt ihr Entwurf erst danach ab, bekommt es ihn (`receive`) statt eines
   * Eintrags hier; so ist gleich, ob Vue das alte Feld vor oder nach dem neuen abbaut. Gibt das Abmelden zurück.
   */
  function adopt(path: string, receive: (draft: ParkedDraft) => void): () => void {
    adopters.set(path, receive)
    return () => {
      if (adopters.get(path) === receive) adopters.delete(path)
    }
  }

  /** Ein gehaltener Wächter, dessen Feld die Datei nicht mehr hält: Er zählt nicht mehr, ohne dass hier etwas geändert wird. */
  function stale(guard: EditGuard | undefined): boolean {
    for (const entry of parked.values()) if (entry.guard === guard) return !entry.held()
    return false
  }

  return { park, take, adopt, prune, stale }
}
