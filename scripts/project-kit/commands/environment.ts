/** `umgebung`: die Felder von `ENVIRONMENT.md` (ADR 0038). */
import {
  DEFAULT_WHITEBOARDS,
  DOC_KEYS,
  EMPTY_FIELDS,
  ENVIRONMENT_FILE,
  type DocKey,
  type EnvironmentFields,
  type EnvironmentProblem
} from '../../../src/shared/environment-file/model'
import { readEnvironmentText } from '../../../src/shared/environment-file/read'
import type { Answer, Command } from '../command'
import type { ProblemReason } from '../files'
import { isListed } from '../folder'
import { heading, listLine } from '../text'

/** Warum die Frontmatter nicht taugt, in den Gründen des Kits; `unreadable` heißt dort: kein gültiges YAML. */
const reasons: Readonly<Record<EnvironmentProblem, ProblemReason>> = {
  'no-head': 'invalid-frontmatter',
  unreadable: 'invalid-frontmatter',
  version: 'version',
  outside: 'outside',
  'too-large': 'too-large'
}

const docWords: Readonly<Record<DocKey, string>> = {
  product: 'Produkt',
  glossary: 'Begriffe',
  decisions: 'Entscheidungen',
  design: 'Gestaltung',
  architecture: 'Architektur'
}

function fieldsText(name: string, fields: EnvironmentFields): string {
  const docs = DOC_KEYS.flatMap((key) => (fields.docs[key] ? [listLine(`${docWords[key]}: ${fields.docs[key]}`)] : []))
  return [
    heading(1, `Umgebung: ${fields.name ?? name}`),
    '',
    listLine(`Backlog: ${fields.backlog ?? 'nicht angegeben'}`),
    listLine(`Whiteboards: ${fields.whiteboards ?? `${DEFAULT_WHITEBOARDS} (Vorgabe)`}`),
    '',
    '## Dokumente',
    '',
    ...(docs.length ? docs : ['keine angegeben']),
    '',
    '## Einrichten',
    '',
    ...(fields.setup.length ? fields.setup.map((step) => listLine(step)) : ['keine Schritte angegeben'])
  ].join('\n')
}

export const environmentCommand: Command = {
  name: 'umgebung',
  usage: '',
  purpose: `Felder von ${ENVIRONMENT_FILE}`,
  arguments: [0, 0],
  options: {},
  run(_call, { files }) {
    const refused = (reason: ProblemReason): Answer => ({
      data: { file: ENVIRONMENT_FILE, state: 'invalid', fields: EMPTY_FIELDS },
      text: `# Umgebung: ${files.name}\n\n${ENVIRONMENT_FILE} ließ sich nicht lesen.`,
      problems: [{ file: ENVIRONMENT_FILE, reason }]
    })
    const read = files.text(ENVIRONMENT_FILE)
    if ('reason' in read) {
      if (read.reason !== 'missing' || isListed(files, ENVIRONMENT_FILE)) return refused(read.reason)
      return {
        data: { file: ENVIRONMENT_FILE, state: 'missing', fields: EMPTY_FIELDS },
        text: `# Umgebung: ${files.name}\n\nEine ${ENVIRONMENT_FILE} gibt es nicht; es gelten die Vorgaben.`
      }
    }
    const parsed = readEnvironmentText(read.text)
    if (parsed.kind === 'problem') return refused(reasons[parsed.problem])
    const { fields, invalid } = parsed
    return {
      data: { file: ENVIRONMENT_FILE, state: 'valid', fields, invalid },
      text: [
        fieldsText(files.name, fields),
        ...(invalid.length ? ['', `Ungültig und darum nicht gesetzt: ${invalid.join(', ')}`] : [])
      ].join('\n'),
      problems: invalid.length ? [{ file: ENVIRONMENT_FILE, reason: 'invalid-fields' }] : []
    }
  }
}
