/**
 * Auswahl und Anmerkungen für den Folgeauftrag aus einem Bericht (agent-driven-interactions/31, fuehrung.md „Bericht“:
 * „Ein Filter ändert die Ansicht, nicht die Auswahl. Versteckte ausgewählte Einträge bleiben über Anzahl und Vorschau
 * erkennbar.“). Rein; die Auswahl hängt an der ID des Befunds, nie am Filter oder an der gezeigten Liste. Gesendet
 * wird erst die bestätigte Vorschau (`ticketPicks`), aus allen gewählten Befunden, auch den ausgeblendeten.
 */
import type { ReportFrame } from '../../../shared/interactions/quick/report'
import type { TicketPick } from '../../../shared/interactions/report-ticket'

/** Was der Nutzer an einem Befund festhält: gewählt, Anmerkung, ob die Anmerkung ins Ticket darf. */
export interface FindingPick {
  picked: boolean
  note: string
  share: boolean
}

export type Picks = ReadonlyMap<string, FindingPick>

const EMPTY: FindingPick = { picked: false, note: '', share: false }

export const pickOf = (picks: Picks, id: string): FindingPick => picks.get(id) ?? EMPTY

/** Die Auswahl mit geändertem Eintrag für `id`; alle anderen bleiben, wie sie sind. */
export function withPick(picks: Picks, id: string, change: Partial<FindingPick>): Picks {
  const next = new Map(picks)
  next.set(id, { ...pickOf(picks, id), ...change })
  return next
}

/** Die gewählten Befunde in der Reihenfolge des Berichts. */
export const pickedIds = (picks: Picks, report: ReportFrame): string[] =>
  report.findings.filter((finding) => pickOf(picks, finding.id).picked).map((finding) => finding.id)

/** Wie viele gewählte Befunde der Filter gerade ausblendet. */
export const hiddenPicks = (picks: Picks, report: ReportFrame, shown: readonly string[]): number =>
  pickedIds(picks, report).filter((id) => !shown.includes(id)).length

/** Was die Vorschau bekommt: jeder gewählte Befund, die Anmerkung nur freigegeben und nicht leer. */
export function ticketPicks(picks: Picks, report: ReportFrame): TicketPick[] {
  return pickedIds(picks, report).map((id) => {
    const { note, share } = pickOf(picks, id)
    const text = note.trim()
    return share && text ? { id, note: text } : { id }
  })
}
