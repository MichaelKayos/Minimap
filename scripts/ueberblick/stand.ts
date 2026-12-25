// Der Stand des Projekts aus Epics, Bereichen, Tickets, Merges und offenen Pull Requests. Reine Auswertung, damit
// derselbe Bestand immer dasselbe ergibt; gelesen wird in lesen.ts, geschrieben wird der Text in ausgabe.ts.
import { columnOf, reviewColumn } from '../../src/shared/workflow/board.ts'
import type { Feature, Ticket, WorkflowConfig } from '../../src/shared/workflow/model.ts'
import type { Verweis, Vorhaben } from './dokumente.ts'

export type Bereich = Pick<Feature, 'id' | 'title' | 'epic'>
export type TicketStand = Pick<Ticket, 'path' | 'feature' | 'title' | 'type' | 'status' | 'stage'>

export interface Merge {
  pr: number
  titel: string
  tag: string
  /** Die Bereiche, deren Dateien der Merge geändert hat, der mit den meisten zuerst. */
  bereiche: string[]
  /** Ob er nur Dokumente, Tickets, Datensätze oder Skills ändert. */
  nurDoku: boolean
  /** Der erste Absatz aus „Worum es geht“, leer ohne Beschreibung. */
  worum: string
  /** Die Zeile „Vorhaben“ der Beschreibung, leer ohne Angabe. */
  vorhaben: string
}

export interface OffenerPr {
  pr: number
  titel: string
  stufe: string
  entwurf: boolean
  labels: string[]
  bereiche: string[]
  /** Wie bei `Merge`. */
  vorhaben: string
}

export interface Bestand {
  config: WorkflowConfig
  bereiche: Bereich[]
  tickets: TicketStand[]
  merges: Merge[]
  /** `undefined`: GitHub hat nicht geantwortet. */
  offen: OffenerPr[] | undefined
  roadmap: Vorhaben[]
}

/** Was eine Spalte des Boards bedeutet, unabhängig von ihrem Titel. `''`: keine der bekannten. */
export type Rolle = 'einordnen' | 'klaeren' | 'bereit' | 'bau' | 'abnahme' | 'fertig' | ''

function rolleVon(spalte: string, config: WorkflowConfig): Rolle {
  if (spalte === reviewColumn(config)?.id) return 'abnahme'
  const { mapping } = config
  const rollen: [string, Rolle][] = [
    [mapping.resolved, 'fertig'],
    [mapping['needs-triage'], 'einordnen'],
    [mapping['needs-info'], 'klaeren'],
    [mapping['ready-for-agent'], 'bereit'],
    [mapping.claimed, 'bau']
  ]
  return rollen.find(([id]) => id === spalte)?.[1] ?? ''
}

interface Ausschnitt {
  merges: Merge[]
  offen: OffenerPr[]
  /** Tickets je Spalte, in der Reihenfolge des Boards, ohne leere Spalten. */
  spalten: { titel: string; rolle: Rolle; anzahl: number }[]
}

export interface Gruppe extends Ausschnitt {
  titel: string
}

export interface VorhabenStand extends Ausschnitt {
  vorhaben: Vorhaben
  /** Merges in seinen Bereichen, die kein Vorhaben nennen: Ohne sie sähe Arbeit wie Stillstand aus. */
  ohneAngabe: number
}

function spaltenVon(
  { config, tickets }: Bestand,
  gehoertDazu: (ticket: TicketStand) => boolean
): Ausschnitt['spalten'] {
  const eigene = tickets.filter(gehoertDazu).map((ticket) => columnOf(ticket, config))
  return config.columns
    .map(({ id, title }) => ({
      titel: title,
      rolle: rolleVon(id, config),
      anzahl: eigene.filter((spalte) => spalte === id).length
    }))
    .filter(({ anzahl }) => anzahl)
}

/**
 * Je Epic ein Ausschnitt, in der Reihenfolge des Feature Backlogs, danach die Bereiche ohne Epic. Ein Pull Request zählt
 * nur in seinem ersten Bereich, dem mit den meisten geänderten Dateien: Sonst zählte ein Aufräumen quer durch alle
 * Bereiche überall mit.
 */
export function nachEpic(bestand: Bestand): Gruppe[] {
  const epics = [...bestand.config.epics, { id: '', title: 'Ohne Epic' }]
  const bekannt = new Set(epics.map(({ id }) => id))
  const epicVon = new Map(bestand.bereiche.map(({ id, epic }) => [id, bekannt.has(epic) ? epic : '']))
  const heimat = ({ bereiche }: { bereiche: string[] }): string => epicVon.get(bereiche[0] ?? '') ?? ''
  return epics.map(({ id, title }) => ({
    titel: title,
    merges: bestand.merges.filter((merge) => heimat(merge) === id),
    offen: (bestand.offen ?? []).filter((pr) => heimat(pr) === id),
    spalten: spaltenVon(bestand, ({ feature }) => (epicVon.get(feature) ?? '') === id)
  }))
}

/** Die Bereiche hinter den Verweisen eines Vorhabens; ein Epic steht für alle seine Bereiche. */
function bereicheVon(verweise: readonly Verweis[], bereiche: readonly Bereich[]): Set<string> {
  return new Set(
    verweise.flatMap((v) => {
      if (v.art === 'bereich') return [v.id]
      return v.art === 'epic' ? bereiche.filter(({ epic }) => epic === v.id).map(({ id }) => id) : []
    })
  )
}

/** Ob ein Ticket zu den Verweisen gehört. */
function ticketsVon(verweise: readonly Verweis[], bereiche: readonly Bereich[]): (ticket: TicketStand) => boolean {
  const eigene = bereicheVon(verweise, bereiche)
  const ohne = new Set(verweise.flatMap((v) => (v.art === 'ohne' ? [v.id] : [])))
  const hat = (art: Verweis['art']) => verweise.some((v) => v.art === art)
  const [alle, bugs] = [hat('alle'), hat('bugs')]
  return ({ feature, type }) => !ohne.has(feature) && (alle || (bugs && type === 'bug') || eigene.has(feature))
}

type Zugeordnet = Pick<Merge, 'pr' | 'vorhaben'>

/**
 * Das Vorhaben eines Pull Requests: das seiner Zeile „Vorhaben“, sonst das erste, das ihn in der Roadmap nennt. Aus
 * seinen Dateien wird es nicht geraten; `undefined` heißt neben der Roadmap.
 */
function vorhabenVon({ pr, vorhaben }: Zugeordnet, roadmap: readonly Vorhaben[]): Vorhaben | undefined {
  if (vorhaben) return roadmap.find(({ titel }) => titel.toLowerCase() === vorhaben.toLowerCase())
  return roadmap.find(({ verweise }) => verweise.some((v) => v.art === 'pr' && v.id === pr))
}

export function nachVorhaben(bestand: Bestand): VorhabenStand[] {
  const { roadmap, merges, offen = [], bereiche } = bestand
  const lose = merges.filter((pr) => !pr.vorhaben && !vorhabenVon(pr, roadmap))
  const inBereichen = ({ verweise }: Vorhaben) => {
    const eigene = bereicheVon(verweise, bereiche)
    return lose.filter((pr) => eigene.has(pr.bereiche[0] ?? '')).length
  }
  return roadmap.map((vorhaben) => ({
    vorhaben,
    ohneAngabe: inBereichen(vorhaben),
    merges: merges.filter((pr) => vorhabenVon(pr, roadmap) === vorhaben),
    offen: offen.filter((pr) => vorhabenVon(pr, roadmap) === vorhaben),
    spalten: spaltenVon(bestand, ticketsVon(vorhaben.verweise, bereiche))
  }))
}

/** Pull Requests ohne Vorhaben. `ohneAngabe`: wie viele davon keine Zeile „Vorhaben“ haben. */
export interface Daneben {
  merges: Merge[]
  offen: OffenerPr[]
  ohneAngabe: number
}

export function nebenDerRoadmap({ roadmap, merges, offen = [] }: Bestand): Daneben {
  const daneben = {
    merges: merges.filter((pr) => !vorhabenVon(pr, roadmap)),
    offen: offen.filter((pr) => !vorhabenVon(pr, roadmap))
  }
  const ohneAngabe = [...daneben.merges, ...daneben.offen].filter(({ vorhaben }) => !vorhaben).length
  return { ...daneben, ohneAngabe }
}

export interface Wartendes {
  vorschlaege: Vorhaben[]
  imReview: OffenerPr[]
  blockiert: OffenerPr[]
  /** Rückfragen in den Bereichen, an denen gerade gearbeitet wird (Horizont „Jetzt“). */
  rueckfragen: TicketStand[]
  /** Alle übrigen Rückfragen, nur als Zahl. */
  weitereRueckfragen: number
  /** Tickets, die noch niemand eingeordnet hat. */
  einordnen: number
  /** Gebaute Tickets, die nur der Nutzer schließen kann, je Bereich, der größte Stapel zuerst. */
  abnahme: { bereich: string; anzahl: number }[]
}

function stapel({ tickets, config }: Bestand): Wartendes['abnahme'] {
  const spalte = reviewColumn(config)?.id
  const anzahl = new Map<string, number>()
  for (const ticket of tickets)
    if (spalte && columnOf(ticket, config) === spalte) anzahl.set(ticket.feature, (anzahl.get(ticket.feature) ?? 0) + 1)
  return [...anzahl].map(([bereich, n]) => ({ bereich, anzahl: n })).sort((a, b) => b.anzahl - a.anzahl)
}

/** Was auf den Nutzer wartet. */
export function wartet(bestand: Bestand): Wartendes {
  const { roadmap, offen = [], tickets, bereiche } = bestand
  // Ein Vorhaben mit `alle` zählt hier nicht: Sonst stünde jede Rückfrage unter „Jetzt“.
  const jetzt = roadmap
    .filter(({ horizont, verweise }) => horizont === 'Jetzt' && !verweise.some(({ art }) => art === 'alle'))
    .map(({ verweise }) => ticketsVon(verweise, bereiche))
  const fragen = tickets.filter(({ status }) => status === 'needs-info')
  const rueckfragen = fragen.filter((ticket) => jetzt.some((passt) => passt(ticket)))
  const blockiert = offen.filter(({ labels }) => labels.includes('blocked'))
  return {
    vorschlaege: roadmap.filter(({ entschieden }) => !entschieden),
    imReview: offen.filter((pr) => pr.stufe === 'in-review' && !blockiert.includes(pr)),
    blockiert,
    rueckfragen,
    weitereRueckfragen: fragen.length - rueckfragen.length,
    einordnen: spaltenVon(bestand, () => true).find(({ rolle }) => rolle === 'einordnen')?.anzahl ?? 0,
    abnahme: stapel(bestand)
  }
}
