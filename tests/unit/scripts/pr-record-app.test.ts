/**
 * Zwei Parser lesen die Akten eines Pull Requests: `scripts/lib/pr-record.mjs` für die Skills und
 * `src/shared/pull-request-record.ts` für die App. Der Test liest jede Akte aus `fixtures/pull-requests/` mit beiden
 * und hält jede Abweichung fest; eine neue muss hier erscheinen.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { parseRecord as readInApp, type RecordContent } from '@src/shared/pull-request-record'
import { describe, expect, it } from 'vitest'
import { newerVersion, parseRecordFile as readInScript, type ParsedRecord } from '../../../scripts/lib/pr-record.mjs'

const FOLDER = 'fixtures/pull-requests'

const inScript = (text: string): ParsedRecord | null | 'wirft' => {
  try {
    return readInScript(text)
  } catch {
    return 'wirft'
  }
}

/** Dieselben Angaben aus beiden Ergebnissen, unter dem Namen des Feldes in der Akte. */
const ofApp = ({ meta, item, body, sections, claim, blockers }: RecordContent) => ({
  ...meta,
  claim: claim && { status: claim.status, since: claim.since },
  blockers,
  assignees: item.assignees,
  pending_assignees: claim?.pending_assignees ?? [],
  description: body,
  sections: sections.trim()
})
const ofScript = ({ meta, description, sections }: ParsedRecord) => ({
  ...meta,
  claim: meta.claim && { status: meta.claim.status, since: meta.claim.since },
  blockers: meta.blocked_by,
  assignees: meta.github?.assignees ?? meta.assignees ?? [],
  pending_assignees: meta.claim?.pending_assignees ?? [],
  description,
  sections
})

const missing = (value: unknown) => value === undefined || value === null || (Array.isArray(value) && !value.length)

/** Die Felder, in denen sich die Ergebnisse unterscheiden; `null`, eine leere Liste und ein fehlendes Feld gelten als gleich. */
function differences(text: string) {
  const app = readInApp(text)
  const script = inScript(text)
  if (script === 'wirft') return app ? 'nur die App liest' : 'beide lehnen ab, das Skript wirft'
  if (!script) {
    if (!newerVersion(text)) throw new Error('Das Skript findet keinen Kopf; dafür gibt es noch keine Akte.')
    return app ? 'nur die App liest' : 'beide lehnen ab'
  }
  if (!app) return 'nur das Skript liest'
  const [left, right]: Record<string, unknown>[] = [ofApp(app), ofScript(script)]
  // `owner` steckt in `assignees` und `pending_assignees`; sein Rohtext ist je Fassung ein anderer.
  const names = [...new Set([...Object.keys(left!), ...Object.keys(right!)])].filter((n) => n !== 'owner')
  return names
    .filter((name) => !(missing(left![name]) && missing(right![name])))
    .filter((name) => !isDeepStrictEqual(left![name], right![name]))
    .sort()
}

/** Je Akte die Abweichungen. Eine leere Liste heißt: beide lesen dasselbe. */
const EXPECTED: Record<string, string | string[]> = {
  // Die App zählt jede Überschrift, die mit `Kommentare` und einem Leerzeichen beginnt, zu den Abschnitten.
  'abweichend-abschnitt.md': ['description', 'sections'],
  // Die App lehnt YAML mit Verweisen ab.
  'abweichend-anker.md': 'nur das Skript liest',
  // Einen Anspruch mit unbekanntem Status verwirft die App, das Skript behält ihn.
  'abweichend-anspruch.md': ['claim'],
  // Dasselbe gilt für eine unbekannte Blockerart (App: `other`) und ein Datum, das kein Text ist (App: `null`).
  'abweichend-blocker.md': ['blockers', 'claim'],
  // Eine neuere Fassung als 3 liest das Skript nicht (ADR 0058), die App keine über 4.
  'abweichend-fassung-7.md': 'beide lehnen ab',
  // Die Zeile mit der Kennung erkennt das Skript nur mit `pr-` am Anfang.
  'abweichend-kennung.md': ['description'],
  // Die App übergeht Fehler im YAML und nimmt, was sich lesen ließ.
  'abweichend-kaputtes-yaml.md': 'nur die App liest',
  // Ebenso jeder andere Verstoß gegen das Schema der App, etwa ein fehlendes Pflichtfeld oder ein falscher Typ.
  // Die Stufe prüft das Skript nicht.
  'abweichend-ohne-titel.md': 'nur das Skript liest',
  'abweichend-stufe.md': 'nur das Skript liest',
  // Nur das Skript hebt Fassung 1 auf Fassung 3.
  'fassung-1.md': 'nur das Skript liest',
  // Das Skript hebt auf Fassung 3 und macht aus `owner` eine ausstehende Übernahme; die App lässt ihn weg.
  'fassung-2-github.md': ['pending_assignees', 'schema_version'],
  'fassung-2-lokal.md': ['schema_version'],
  // Das Skript lässt den Spiegel der GitHub-Kommentare weg, die App behält ihn.
  'fassung-3-github.md': ['sections'],
  'fassung-3-lokal.md': [],
  // Mit Azure DevOps gekoppelt: Nur Minimap schreibt sie, darum liest das Skript sie nicht.
  'fassung-4-azure.md': 'nur die App liest'
}

describe('Akten mit dem Skript und mit der App gelesen (fixtures/pull-requests)', () => {
  it('nennt jede Abweichung', () => {
    const files = readdirSync(FOLDER)
    const found = files.map((file) => [file, differences(readFileSync(`${FOLDER}/${file}`, 'utf8'))])
    expect(Object.fromEntries(found)).toEqual(EXPECTED)
  })
})
