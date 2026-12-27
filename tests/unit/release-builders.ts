/** Releases, ihre Dateien und ihre Tickets für Tests (ADR 0042), mit Vorgaben für alles, worauf es nicht ankommt. */
import type { ReleaseFile } from '@src/shared/releases/change'
import type { ReadRelease, Release } from '@src/shared/releases/model'
import { readRelease } from '@src/shared/releases/read'
import type { Ticket } from '@src/shared/workflow/model'
import { entryPath } from '@src/shared/brands'
import { ticket } from './builders'

export function release(fields: Partial<Release> = {}): Release {
  return {
    version: '0.1.0',
    name: undefined,
    plannedReleaseDate: undefined,
    releaseDate: undefined,
    status: 'planned',
    scope: [],
    shipped: [],
    criteria: [],
    followUps: [],
    body: '',
    ...fields
  }
}

const fileOf = (fileName: string, read: ReadRelease): ReleaseFile => ({
  fileName,
  path: entryPath(`.scratch/releases/plan/${fileName}`),
  hash: `h-${fileName}`,
  read
})

/** Eine gültige Datei mit diesen Feldern. */
export function releaseFile(fields: Partial<Release> = {}): ReleaseFile {
  const one = release(fields)
  return fileOf(`${one.version}.md`, { state: 'valid', release: one })
}

/** Dieselbe Datei mit neuem Stand auf der Platte. */
export const newer = (file: ReleaseFile): ReleaseFile => ({ ...file, hash: `neu-${file.fileName}` })

/** Eine Datei, gelesen wie in der App aus ihrer Frontmatter. */
export const readFile = (fileName: string, head: string): ReleaseFile =>
  fileOf(fileName, readRelease(fileName, `---\n${head}\n---\n`))

/** Ein Ticket `<bereich>/NN` mit passendem Pfad. */
export function numbered(id: string, fields: Omit<Partial<Ticket>, 'path' | 'sessions'> = {}): Ticket {
  const [area = '', number = ''] = id.split('/')
  return ticket({ path: `.scratch/${area}/issues/${number}-x.md`, feature: area, number, ...fields })
}
