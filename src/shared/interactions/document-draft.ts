/**
 * Der Entwurf einer Übernahme in ein Projektdokument (agent-driven-interactions/38, Q45): Ziel, Art und was die App
 * dort schreibt, getrennt von der Quelle, die ihn baut (heute die beantwortete Fragerunde, Ticket 16; später Bericht
 * 31, ADR 53, Stil 48). Rein, ohne Dateisystem; geprüft und geschrieben wird in
 * `main/interaction-frame/document-adoption.ts`.
 *
 * Ein Entwurf hängt nur an der gesendeten Antwort und an der Fassung, nie an einem Merker: Dieselbe Antwort ergibt
 * denselben Entwurf, auch nach einem abgelehnten Schreiben oder einem Neustart. Darum legt eine Wiederholung keinen
 * zweiten Eintrag an (markierter Abschnitt mit fester ID, bzw. dasselbe Mitglied im JSON).
 */
import type { EntryPath } from '../brands'
import type { DiffView } from '../git/diff-lines'
import { withSection } from './document-section'
import type { DocumentKind } from './document-target'
import { withMember, type JsonMemberProblem } from './json-member'

/** Ein markierter Markdown-Abschnitt (`withSection`) mit dem Schlüssel `key`. */
interface SectionDraft {
  kind: Exclude<DocumentKind, 'config'>
  path: EntryPath
  key: string
  lines: string[]
}

/** Ein Mitglied einer JSON-Konfiguration (`withMember`) an `pointer`. */
interface ConfigDraft {
  kind: 'config'
  path: EntryPath
  pointer: string
  value: unknown
}

export type DocumentDraft = SectionDraft | ConfigDraft

/** Der Text mit dem Entwurf, oder warum er sich so nicht schreiben lässt. */
export function draftedText(text: string | undefined, draft: DocumentDraft): string | { problem: JsonMemberProblem } {
  if (draft.kind === 'config') return withMember(text, draft.pointer, draft.value)
  return withSection(text, draft.key, draft.lines)
}

/**
 * Die Änderungsvorschau einer Übernahme: Art und Ziel relativ zum Arbeitsordner, die Fassung der Frage, aus deren
 * Antwort der Entwurf stammt, der gelesene Stand (`null`: Datei fehlt und entsteht neu), der Diff und ob der Entwurf
 * schon so dasteht (dann gibt es nichts zu schreiben).
 */
export interface AdoptionPreview {
  kind: DocumentKind
  path: string
  version: number
  fileVersion: string | null
  diff: DiffView
  adopted: boolean
}

/** Nach dem Bestätigen: ob die Datei geschrieben wurde; `false`, wenn der Entwurf schon so dastand. */
export interface AdoptionDone {
  written: boolean
}
