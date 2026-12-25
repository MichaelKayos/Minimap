/** Gemeinsames der Tests zum Leitstand: Dateien, wie sie auf der Platte stehen, durch die echten Schemas gelesen. */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { onTestFinished } from 'vitest'
import { leitstand, type Surroundings } from '@scripts/leitstand/befehle.ts'
import {
  type Department,
  departmentSchema,
  readLenient,
  readStrict,
  type Run,
  runSchema
} from '@scripts/leitstand/schema.ts'

export const NOW = Date.parse('2026-01-05T12:00:00Z')
export const updated = '2026-01-05T11:30:00Z'

export function runOf(value: object): Run {
  const read = readStrict(runSchema, value, 'lauf.json')
  if ('ok' in read) return read.ok
  throw new Error(read.problems.join('\n'))
}

/** Die Datei eines Fachbereichs, gelesen; `part` ergänzt oder ersetzt Angaben. */
export function file(id: string, part: object): Department {
  const { value } = readLenient(departmentSchema, { updated, state: 'arbeitet', doing: 'baut', ...part }, `${id}.json`)
  if (!value) throw new Error(`${id} ist nicht lesbar`)
  return { ...value, id, title: id }
}

export function tempFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'minimap-leitstand-')))
  onTestFinished(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }))
  return folder
}

export const gitIn = (folder: string, ...args: string[]): string =>
  execFileSync('git', ['-C', folder, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' })

/** Ein Ordner mit `lauf.json` und dem Befehl darin, ohne Prozess, Uhr und Browser. */
export function workshop(run: object, around: Surroundings = {}) {
  const root = tempFolder()
  const path = join(root, 'lauf.json')
  writeFileSync(path, JSON.stringify(run))
  const call = (args: string[], stdin = '') =>
    leitstand([...args, '--lauf', 'lauf.json'], root, {
      stdin: () => stdin,
      now: () => NOW,
      browser: () => undefined,
      ...around
    })
  return { root, call, text: () => readFileSync(path, 'utf8'), read: () => JSON.parse(readFileSync(path, 'utf8')) }
}
