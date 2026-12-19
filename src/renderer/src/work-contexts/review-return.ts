/**
 * Der Rückweg von der Prüfseite zum Reiter „Reviews“ eines Arbeitsstands (M15, Ticket 76;
 * `specs/m15-reviews.md`, „Rückweg und Unterbrechungen“). Die Route der Prüfseite kennt weiter nur
 * Art und Ticketpfad; der Ursprung gilt je Fenster und bleibt innerhalb der Prüfseite, auch über
 * eine Serie hinweg. Wer die Prüfseite anders betritt (Backlog, Seitenleiste), hat keinen Ursprung
 * und behält seinen bisherigen Rückweg. Reine Logik ohne Vue.
 */

/** Wo der Nutzer die Prüfung geöffnet hat: Umgebung, Arbeitsstand, Zeile und Scrollposition. */
export interface ReviewOrigin {
  environment: string
  contextId: string
  /** Der Ticketpfad der geöffneten Zeile; dorthin kehrt der Fokus zurück. */
  focus: string
  scroll: number
  /** Die Prüfseite ist erreicht; davor gilt der Ursprung nur für genau diesen Pfad. */
  entered: boolean
}

/** Was der Reiter beim Zurückkommen wiederherstellt. */
export type ReviewRestore = Pick<ReviewOrigin, 'contextId' | 'focus' | 'scroll'>

/** Die Ansicht, so weit der Rückweg sie liest (`View` aus `frame/view-history.ts`). */
interface Place {
  kind: string
  path?: string | null
  id?: string
}

/** Nach jedem Wechsel des Hauptbereichs: Ursprung behalten, einlösen oder verwerfen. */
export function afterNavigation(
  origin: ReviewOrigin | undefined,
  before: Place,
  after: Place
): { origin: ReviewOrigin | undefined; restore?: ReviewRestore } {
  if (!origin) return { origin }
  if (after.kind === 'review') {
    if (before.kind === 'review') return { origin: origin.entered ? origin : undefined }
    return { origin: !origin.entered && origin.focus === after.path ? { ...origin, entered: true } : undefined }
  }
  const back =
    origin.entered && before.kind === 'review' && after.kind === 'workContext' && after.id === origin.contextId
  if (!back) return { origin: undefined }
  const { contextId, focus, scroll } = origin
  return { origin: undefined, restore: { contextId, focus, scroll } }
}

/**
 * Wohin „Zurück“ führt: zum Arbeitsstand, solange es ihn im selben Projekt gibt, sonst sicher zur
 * Übersicht; nie zu einem gleichnamigen anderen Stand.
 */
export function returnTarget(
  origin: Pick<ReviewOrigin, 'environment' | 'contextId'>,
  environment: string | undefined,
  exists: (id: string) => boolean
): 'context' | 'overview' {
  return origin.environment === environment && exists(origin.contextId) ? 'context' : 'overview'
}
