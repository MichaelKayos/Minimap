/**
 * Falsch benannte Felder in den Laufdateien: Listen und was einen Befund oder eine Frage schwer macht. Unbekannte Felder bleiben erlaubt; heißt aber eines fast wie eine Liste, die
 * der Leitstand liest, oder wie ihre Option auf der Kommandozeile, zählte sein Inhalt sonst wortlos nicht. Ohne Node.
 */
import { asObject } from '../../src/shared/util/as-object.ts'
import { TEXT } from './beschriftung.ts'
import type { Run } from './schema.ts'

/** Je Feld die Wörter, unter denen `aendern` oder ein Leser es nennt. */
const DEPARTMENT = {
  packages: ['pakete', 'paket'],
  findings: ['befunde', 'befund'],
  questions: ['fragen', 'frage'],
  progress: ['fortschritt']
}
/** Ohne sie hielte ein Befund nichts auf, und eine Frage stünde da, als eilte sie nicht. */
const FINDING = { severity: ['schwere'], title: ['titel'], package: ['paket'], state: ['zustand'] }
const QUESTION = { blocks: ['haelt-auf', 'hält-auf'], answer: ['antwort'] }
const TICKETS = { tickets: [] }
const STRAND = { ...TICKETS, milestones: ['meilensteine', 'meilenstein'] }
const RUN = {
  packages: DEPARTMENT.packages,
  findings: DEPARTMENT.findings,
  questions: DEPARTMENT.questions,
  strands: ['stränge', 'straenge', 'strang'],
  departments: ['fachbereiche', 'fachbereich'],
  recent: ['geschafft']
}

/** Höchstens ein Zeichen zu viel, zu wenig oder falsch, wie bei `finding`. */
function isNear(a: string, b: string): boolean {
  let start = 0
  while (start < a.length && a[start] === b[start]) start += 1
  let end = 0
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end += 1
  return Math.max(a.length, b.length) - start - end <= 1
}

/** Ein Text oder eine nicht leere Liste. */
const holdsSomething = (value: unknown): boolean =>
  typeof value === 'string' ? !!value : typeof value === 'object' && value !== null && Object.keys(value).length > 0
/** Sätze und Zahlen unter einem fremden Namen sind bei der Datei selbst erlaubt; eine Liste ist dort immer eine Liste. */
const holdsList = (value: unknown): boolean => typeof value === 'object' && holdsSomething(value)

function misnamed(
  holder: unknown,
  fields: Readonly<Record<string, readonly string[]>>,
  place: string,
  counts = holdsList
): string[] {
  return Object.entries(asObject(holder)).flatMap(([key, value]) => {
    if (Object.hasOwn(fields, key) || !counts(value)) return []
    const word = key.toLowerCase()
    const meant = Object.keys(fields).find((name) => fields[name]?.includes(word) || isNear(word, name))
    return meant ? [TEXT.warnings.misnamed(`${place}${key}`, meant)] : []
  })
}

/** In den Befunden und Fragen einer Datei; was keine Liste ist, meldet schon das Schema. */
function misnamedInItems(holder: unknown, file: string): string[] {
  const { findings, questions } = asObject(holder)
  const inside = (list: unknown, name: string, fields: Readonly<Record<string, readonly string[]>>): string[] =>
    Array.isArray(list)
      ? list.flatMap((one, at) => misnamed(one, fields, `${file}: ${name}[${at}].`, holdsSomething))
      : []
  return [...inside(findings, 'findings', FINDING), ...inside(questions, 'questions', QUESTION)]
}

/** In der Datei eines Fachbereichs; `file` ist ihr Name. */
export const misnamedInDepartment = (json: unknown, file: string): string[] => [
  ...misnamed(json, DEPARTMENT, `${file}: `),
  ...misnamedInItems(json, file)
]

/** In `lauf.json`, ohne die Angaben, die ein Fachbereich dort über sich selbst macht. */
export const misnamedInRun = (run: Run): string[] => [
  ...misnamed(run, RUN, 'lauf.json: '),
  ...misnamedInItems(run, 'lauf.json'),
  ...run.strands.flatMap((strand, at) => [
    ...misnamed(strand, STRAND, `lauf.json: strands[${at}].`),
    ...strand.milestones.flatMap((one, place) =>
      misnamed(one, TICKETS, `lauf.json: strands[${at}].milestones[${place}].`)
    )
  ])
]
