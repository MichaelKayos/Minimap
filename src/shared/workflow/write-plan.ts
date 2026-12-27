/**
 * Die Entscheidungen beim Schreiben des Boards, ohne Dateisystem: Fakten
 * hinein (Namen in einem Ordner, Texte), Entscheidung heraus (Zielname, neuer
 * Text, Eingabe des nächsten Schritts). Der Hauptprozess liest, ruft diese
 * Funktionen und schreibt (`src/main/workflow/write-*.ts`, `read.ts`).
 */
import { childEntry, type EntryPath, type SessionId } from '../brands'
import type { Language } from '../i18n'
import { newTicketText, type NewTicket } from './apply-change'
import { nextNumber } from './board'
import { featureSpecMarkdown, setSpecEpic } from './epics'
import { markedSpec } from './feature-marks'
import { sniffImageType, TICKET_ASSETS, ticketImageName } from './images'
import { editFeatureSpec, featureInfo, ISSUE_FILE, removeField, setField, ticketLocation } from './markdown'
import { FEATURE_MARKS, MAX_TICKET_IMAGE_BYTES, MAX_TICKET_IMAGES, type FeatureMark, type TicketImage } from './model'
import { relativePath } from './paths'
import { fileHeadings, firstTickets, sunsetNotes } from './prompt'

/** Die Markierungen, die ein Schreiben ändert; was fehlt, bleibt, wie es ist. */
export type FeatureMarkChanges = { [mark in FeatureMark]?: boolean | undefined }

/** Ein Ticket im Basisordner, relativ zur Umgebung; `undefined`, wenn `path` keines ist. */
export function ticketTarget(root: string, path: string): EntryPath | undefined {
  const relative = relativePath(path)
  if (!relative || !relative.startsWith(`${root}/`) || !ticketLocation(relative)) return undefined
  if (relative.split('/').length !== root.split('/').length + 3) return undefined
  return relative
}

/** Ist `name` ein einzelner Ordnername, wie er im Basisordner liegt (kein Pfad)? */
export const isFolderName = (name: string): boolean => relativePath(name) === name && !name.includes('/')

/** Taugen die Bilder? Nur an einem Bug, höchstens `MAX_TICKET_IMAGES`, und der Inhalt trägt den genannten Typ. */
export function imagesValid(input: Pick<NewTicket, 'bug' | 'images'>): boolean {
  const images = input.images ?? []
  if (!images.length) return true
  if (!input.bug || images.length > MAX_TICKET_IMAGES) return false
  return images.every(
    ({ type, data }) =>
      data.byteLength > 0 && data.byteLength <= MAX_TICKET_IMAGE_BYTES && sniffImageType(data) === type
  )
}

/** Die vergebenen Nummern aus den Namen in `issues/` und, wenn es Bilder gibt, in `issues/assets`. */
export function usedNumbers(issueNames: readonly string[], assetNames: readonly string[]): string[] {
  return [...issueNames, ...assetNames].map((name) => ISSUE_FILE.exec(name)?.[1] ?? /^(\d+)-/.exec(name)?.[1] ?? '0')
}

/** Der Ordner der Bilder eines neuen Tickets; `undefined` ohne Bilder. */
export const assetsFolder = (issues: EntryPath, input: Pick<NewTicket, 'images'>): EntryPath | undefined =>
  input.images?.length ? childEntry(issues, TICKET_ASSETS) : undefined

/** Was ein neues Ticket schreibt: Pfad, Text und Bilder, alle relativ zur Umgebung. */
interface NewTicketFiles {
  path: EntryPath
  text: string
  images: { file: EntryPath; data: TicketImage['data'] }[]
}

/**
 * Das Ticket mit der nächsten freien Nummer zu den Namen, die es schon gibt.
 * `assets`: der Ordner der Bilder (`assetsFolder`). `undefined`, wenn `slug`
 * kein einzelner Name ist (`childEntry`).
 */
export function newTicketFiles(
  input: NewTicket,
  slug: string,
  issues: EntryPath,
  assets: EntryPath | undefined,
  names: { issues: readonly string[]; assets: readonly string[] },
  language: Language
): NewTicketFiles | undefined {
  const number = nextNumber(usedNumbers(names.issues, names.assets))
  const images = input.images ?? []
  const imageNames = images.map(({ type }, index) => ticketImageName(number, slug, index + 1, type))
  const path = childEntry(issues, `${number}-${slug}.md`)
  const files = images.flatMap(({ data }, index) => {
    const file = assets && childEntry(assets, imageNames[index]!)
    return file ? [{ file, data }] : []
  })
  if (path === undefined || files.length !== images.length) return undefined
  return { path, text: newTicketText(input, number, imageNames, language), images: files }
}

/**
 * Das Ticket „Erstes Konzept“ eines neuen Features, nur mit `startSession` und
 * nur in einen `issues/`-Ordner ohne Ticket: Beim Ergänzen eines Teilzustands
 * entsteht kein zweites. `names`: die Namen dort, `undefined`, wenn sie sich nicht lesen lassen.
 */
export function firstTicketInput(
  feature: string,
  names: readonly string[] | undefined,
  startSession: boolean,
  language: Language
): NewTicket | undefined {
  if (!startSession || !names || names.some((name) => ISSUE_FILE.test(name))) return undefined
  return { feature, type: 'grilling', ...firstTickets[language] }
}

/** Gibt es den Feature-Ordner schon? Auch unter macOS und Windows, die Groß- und Kleinschreibung nicht trennen. */
export const featureFolderTaken = (names: readonly string[], slug: string): boolean =>
  names.some((name) => name.toLowerCase() === slug)

/** Der Vermerk, den „Feature einstellen“ in ein offenes Ticket schreibt. */
export function sunsetNote(language: Language, date: string, previousStatus: string, reason: string): string {
  return sunsetNotes[language](date, previousStatus, reason.replace(/\s+/g, ' ').trim())
}

/**
 * Die neue `spec.md` für „Feature bearbeiten“; `current`: der Text der Datei, `undefined` ohne sie.
 * `epic` und die Markierungen (`FEATURE_MARKS`): ohne Angabe bleibt die Zeile, wie sie ist.
 */
export function editedFeatureSpec(
  current: string | undefined,
  feature: { title: string },
  input: { title: string; description: string; epic?: string | undefined } & FeatureMarkChanges,
  language: Language
): string {
  const marked = (text: string): string =>
    FEATURE_MARKS.reduce((spec, mark) => {
      const on = input[mark]
      return on === undefined ? spec : (markedSpec(spec, input, mark, on, language) ?? spec)
    }, text)
  if (current === undefined) {
    return marked(
      featureSpecMarkdown({
        title: input.title,
        description: input.description.trim(),
        epic: input.epic,
        ticketsHeading: fileHeadings[language].tickets
      })
    )
  }
  const edited = editFeatureSpec(
    current,
    { title: feature.title },
    { title: input.title, description: input.description }
  )
  return marked(input.epic === undefined ? edited : setSpecEpic(edited, input.epic || undefined))
}

/**
 * Die neue `spec.md` beim Zuordnen eines Epics (`epic` leer: entfernen). Ohne
 * Datei entsteht eine mit Titel, Beschreibung und Epic; beim Entfernen gibt es
 * dort nichts zu tun (`undefined`).
 */
export function assignedEpicSpec(
  current: string | undefined,
  feature: { title: string; description: string },
  epic: string,
  language: Language
): string | undefined {
  if (current !== undefined) return setSpecEpic(current, epic || undefined)
  return epic
    ? featureSpecMarkdown({
        title: feature.title,
        description: feature.description,
        epic,
        ticketsHeading: fileHeadings[language].tickets
      })
    : undefined
}

/** Unterordner und Dateien eines Ordners, ohne versteckte Einträge; Verweise zählen zu beiden (der Port prüft sie beim Lesen). */
export function visibleEntries(entries: readonly { name: string; kind: string }[]): {
  folders: string[]
  files: string[]
} {
  const visible = entries.filter(({ name }) => !name.startsWith('.'))
  return {
    folders: visible
      .filter(({ kind }) => kind === 'folder' || kind === 'link')
      .map(({ name }) => name)
      .sort(),
    files: visible
      .filter(({ kind }) => kind === 'file' || kind === 'link')
      .map(({ name }) => name)
      .sort()
  }
}

/** Was im Feature-Ordner liegt; `undefined`, wenn er kein Feature ist (ohne `spec.md`, `map.md` und `issues/`). */
export function featureShape(
  entries: { folders: readonly string[]; files: readonly string[] },
  issueEntries: { files: string[] } | undefined
): { hasSpec: boolean; hasMap: boolean; issueEntries: { files: string[] } | undefined } | undefined {
  const hasSpec = entries.files.includes('spec.md')
  const hasMap = entries.files.includes('map.md')
  if (!hasSpec && !hasMap && !issueEntries) return undefined
  return { hasSpec, hasMap, issueEntries }
}

/**
 * Die neue `spec.md`, wenn eine Session ans Feature selbst kommt (sessions/54):
 * die ID in `sessions:`, sonst bleibt alles. Ohne Datei entsteht eine mit
 * Titel, Beschreibung und der Liste. `undefined`, wenn die Session schon dort steht.
 */
export function linkedSessionSpec(
  current: string | undefined,
  feature: { title: string; description: string },
  sessionId: SessionId,
  language: Language
): string | undefined {
  if (current === undefined) {
    const created = featureSpecMarkdown({
      title: feature.title,
      description: feature.description,
      ticketsHeading: fileHeadings[language].tickets
    })
    return setField(created, 'sessions', [sessionId])
  }
  const { sessions } = featureInfo('', current)
  return sessions.includes(sessionId) ? undefined : setField(current, 'sessions', [...sessions, sessionId])
}

/**
 * Die neue `spec.md`, wenn eine Session vom Feature selbst gelöst wird
 * (sessions/55): ohne ihre IDs in `sessions:`; wird die Liste leer, fällt die
 * Zeile weg. `undefined`, wenn keine der IDs dort steht oder es keine Datei gibt.
 */
export function unlinkedSessionSpec(current: string | undefined, sessionIds: readonly SessionId[]): string | undefined {
  if (current === undefined) return undefined
  const { sessions } = featureInfo('', current)
  const rest = sessions.filter((id) => !sessionIds.includes(id))
  if (rest.length === sessions.length) return undefined
  return rest.length ? setField(current, 'sessions', rest) : removeField(current, 'sessions')
}
