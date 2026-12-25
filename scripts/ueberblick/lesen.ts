// Liest den Bestand: Dateien des Arbeitsordners, Merges von origin/main, offene Pull Requests von GitHub. Schreibt nichts.
import { execFile } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import * as v from 'valibot'
import { areaFolders, featureShape, ticketFiles, visibleEntries } from '../../src/shared/workflow/board-folders.ts'
import { defaultConfig } from '../../src/shared/workflow/config.ts'
import { featureInfo, readTicket } from '../../src/shared/workflow/markdown.ts'
import type { Ticket, WorkflowConfig } from '../../src/shared/workflow/model.ts'
import { parseRepoConfig } from '../../src/shared/workflow/repo-config.ts'
import { ORDNER } from './dokumente.ts'
import type { Bereich, Merge, OffenerPr, TicketStand } from './stand.ts'

const run = promisify(execFile)

async function programm(name: string, root: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await run(name, args, {
      cwd: root,
      windowsHide: true,
      timeout: 30_000,
      maxBuffer: 64 * 1024 * 1024
    })
    return stdout
  } catch {
    return undefined
  }
}

const git = (root: string, ...args: string[]): Promise<string | undefined> => programm('git', root, args)

const text = (pfad: string): Promise<string | undefined> => readFile(pfad, 'utf8').catch(() => undefined)

async function namen(ordner: string): Promise<string[]> {
  return (await readdir(ordner).catch(() => [])).sort()
}

export async function leseConfig(root: string): Promise<WorkflowConfig> {
  const vorgabe = defaultConfig(
    { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
    '',
    '',
    ''
  )
  const gelesen = parseRepoConfig((await text(join(root, '.minimap/workflow.json'))) ?? '{}', vorgabe)
  return gelesen.kind === 'ok' ? gelesen.config : vorgabe
}

/** Unterordner und Dateien eines Ordners in der Form des Boards; `undefined`, wenn er sich nicht lesen lässt. */
async function eintraege(ordner: string): Promise<ReturnType<typeof visibleEntries> | undefined> {
  const gelesen = await readdir(ordner, { withFileTypes: true }).catch(() => undefined)
  return (
    gelesen &&
    visibleEntries(
      gelesen.map((eintrag) => ({
        name: eintrag.name,
        kind: eintrag.isSymbolicLink() ? 'link' : eintrag.isDirectory() ? 'folder' : eintrag.isFile() ? 'file' : 'other'
      }))
    )
  )
}

/** Ein Bereich mit seinen Tickets; `undefined`, wenn der Ordner nach der Regel des Boards keiner ist. */
async function leseBereich(
  root: string,
  basis: string,
  id: string
): Promise<{ bereich: Bereich; tickets: TicketStand[] } | undefined> {
  const ordner = join(root, basis, id)
  const inhalt = await eintraege(ordner)
  if (!inhalt) return undefined
  const issues = inhalt.folders.includes('issues') ? await eintraege(join(ordner, 'issues')) : undefined
  const form = featureShape(inhalt, issues)
  if (!form) return undefined
  const { title, epic } = featureInfo(id, form.hasSpec ? await text(join(ordner, 'spec.md')) : undefined)
  const tickets = await Promise.all(
    ticketFiles(issues).map(async (name) => {
      const pfad = `${basis}/${id}/issues/${name}`
      return readTicket(pfad as Ticket['path'], (await text(join(root, pfad))) ?? '', '')
    })
  )
  return { bereich: { id, title, epic }, tickets: tickets.filter((ticket) => ticket !== undefined) }
}

/** Die Bereiche und Tickets im Basisordner, nach derselben Regel wie das Board (`board-folders.ts`). */
export async function leseBereiche(root: string, basis: string) {
  const ids = areaFolders((await eintraege(join(root, basis))) ?? { folders: [] })
  const alle = (await Promise.all(ids.map((id) => leseBereich(root, basis, id)))).filter((eins) => eins !== undefined)
  return { bereiche: alle.map(({ bereich }) => bereich), tickets: alle.flatMap(({ tickets }) => tickets) }
}

/** Was die Beschreibung eines Pull Requests über ihn sagt. */
interface Angaben {
  /** Der erste Absatz unter „Worum es geht“ (der Satz zu „Was“), ohne diesen Abschnitt der erste Absatz überhaupt. */
  worum: string
  /** Die Zeile „Vorhaben“: ein Titel aus der Roadmap oder „neben der Roadmap“, leer ohne Angabe. */
  vorhaben: string
}

export function angabenAus(beschreibung: string): Angaben {
  const text = beschreibung.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '')
  const abschnitt = /^## Worum es geht\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text)?.[1] ?? text
  const zeile = /^\*\*Vorhaben:\*\*(.*)$/m
  const absaetze = abschnitt
    .replace(zeile, '')
    .replace(/^\*\*(?:Was|Nutzen|Outcome):\*\*/gm, '')
    .split(/\n\s*\n/)
  const worum = absaetze.map((absatz) => absatz.trim()).find((absatz) => /^(?![#\-|`]|🤖)./u.test(absatz)) ?? ''
  return { worum: worum.replace(/\s+/g, ' '), vorhaben: zeile.exec(abschnitt)?.[1]?.trim() ?? '' }
}

const gemergt = v.array(v.object({ number: v.number(), body: v.nullish(v.string(), '') }))

/** Die Angaben der zuletzt gemergten Pull Requests von GitHub; leer, wenn es nicht antwortet. */
async function leseGemergte(root: string): Promise<[number, Angaben][]> {
  const args = ['pr', 'list', '--state', 'merged', '--limit', '300', '--json', 'number,body']
  const gelesen = v.safeParse(v.pipe(v.string(), v.parseJson(), gemergt), await programm('gh', root, args))
  return gelesen.success ? gelesen.output.map(({ number, body }) => [number, angabenAus(body)]) : []
}

/** Die Nummer bei GitHub aus einem Datensatz, `0` ohne; andere Plattformen zählen ihre PRs selbst. */
export const nummerAus = (datensatz: string): number =>
  Number(/^github:\r?\n(?: .*\n)*? {2}number: (\d+)\r?$/m.exec(datensatz)?.[1] ?? 0)

/** Die Angaben je Pull Request: von GitHub, sonst aus den Datensätzen; nicht jeder Pull Request hat einen. */
export async function leseAngaben(root: string): Promise<Map<number, Angaben>> {
  const ordner = join(root, '.minimap/pull-requests')
  const gemergte = leseGemergte(root)
  const eintraege = await Promise.all(
    (await namen(ordner)).map(async (name) => {
      const inhalt = (await text(join(ordner, name))) ?? ''
      return [nummerAus(inhalt), angabenAus(inhalt)] as const
    })
  )
  return new Map([...eintraege.filter(([nummer]) => nummer), ...(await gemergte)])
}

/** Der Branch, auf dem gemergt wird: von GitHub geholt, sonst lokal. */
export async function hauptzweig(root: string): Promise<{ ref: string; commit: string; tag: string } | undefined> {
  for (const ref of ['origin/main', 'main', 'HEAD']) {
    const zeile = await git(root, 'log', '-1', '--format=%h %cs', ref, '--')
    const [commit, tag] = (zeile ?? '').trim().split(' ')
    if (commit && tag) return { ref, commit, tag }
  }
  return undefined
}

/** Der ausgecheckte Branch und wie viele Commits von `ref` ihm fehlen. */
export async function ausgecheckt(root: string, ref: string): Promise<{ branch: string; fehlen: number }> {
  const [branch, fehlen] = await Promise.all([
    git(root, 'rev-parse', '--abbrev-ref', 'HEAD'),
    git(root, 'rev-list', '--count', '--first-parent', `HEAD..${ref}`)
  ])
  return { branch: branch?.trim() ?? 'HEAD', fehlen: Number(fehlen ?? 0) }
}

/** Bereiche nach der Zahl ihrer geänderten Dateien, bei Gleichstand nach Namen. */
export function bereicheAus(pfade: readonly string[], basis: string): string[] {
  const anzahl = new Map<string, number>()
  for (const pfad of pfade) {
    if (!pfad.startsWith(`${basis}/`)) continue
    const [bereich, rest] = pfad.slice(basis.length + 1).split('/')
    if (bereich && rest) anzahl.set(bereich, (anzahl.get(bereich) ?? 0) + 1)
  }
  return [...anzahl].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1)).map(([bereich]) => bereich)
}

/** Nummer und Titel eines Merges. Zusammengeführt steht der Titel in der Beschreibung, gequetscht im Betreff. */
function prAus(betreff: string, beschreibung: readonly string[]): { pr: number; titel: string } | undefined {
  const gequetscht = /^(.*) \(#(\d+)\)$/.exec(betreff)
  if (gequetscht) return { pr: Number(gequetscht[2]), titel: gequetscht[1] ?? '' }
  const zusammen = /^Merge pull request #(\d+) /.exec(betreff)
  if (!zusammen) return undefined
  const titel = beschreibung.map((zeile) => zeile.trim()).find(Boolean)
  return { pr: Number(zusammen[1]), titel: titel ?? betreff.replace(/^.* from [^/]+\//, '') }
}

/** Pfade, die nichts am Produkt ändern: Dokumente, Tickets, Datensätze und Skills. */
const DOKU = /^(docs|\.scratch|\.minimap|\.claude)\/|^[^/]+\.md$/

/** Ein Eintrag aus `git log`: Tag, Betreff und Text, dahinter die geänderten Pfade. Ohne Nummer ist er kein Merge. */
export function mergeAus(eintrag: string, basis: string, angaben: ReadonlyMap<number, Angaben>): Merge | undefined {
  const [kopf = '', pfade = ''] = eintrag.split('\x1f')
  const [tag = '', betreff = '', ...beschreibung] = kopf.split('\n')
  const gefunden = prAus(betreff, beschreibung)
  if (!gefunden) return undefined
  const geaendert = pfade.split('\n').filter(Boolean)
  const nurDoku = geaendert.length > 0 && geaendert.every((pfad) => DOKU.test(pfad))
  const bereiche = bereicheAus(geaendert, basis)
  return { ...gefunden, tag, bereiche, nurDoku, ...(angaben.get(gefunden.pr) ?? { worum: '', vorhaben: '' }) }
}

/** Die Merges nach `ref`, der neueste zuerst. `bereich`: ein Bereich von Commits wie `v1..origin/main`. */
export async function leseMerges(
  root: string,
  bereich: string,
  basis: string,
  angaben: ReadonlyMap<number, Angaben>
): Promise<Merge[] | undefined> {
  const format = '--format=%x1e%cs%n%s%n%b%x1f'
  const args = ['log', '--first-parent', '-m', '--name-only', '--no-renames', format, bereich, '--']
  const ausgabe = await git(root, '-c', 'core.quotePath=false', ...args)
  return ausgabe
    ?.split('\x1e')
    .slice(1)
    .flatMap((eintrag) => mergeAus(eintrag, basis, angaben) ?? [])
}

/** Der jüngste Commit vor einem Tag, als Anfang für `leseMerges`; `undefined`, wenn es keinen gibt. */
export async function commitVor(root: string, ref: string, tag: string): Promise<string | undefined> {
  const zeilen = (await git(root, 'log', '--first-parent', '--format=%H %cs', ref, '--'))?.trim().split('\n') ?? []
  return zeilen.find((zeile) => zeile.slice(41) < tag)?.slice(0, 40)
}

const antwort = v.array(
  v.object({
    number: v.number(),
    title: v.string(),
    body: v.nullish(v.string(), ''),
    isDraft: v.boolean(),
    labels: v.array(v.object({ name: v.string() }))
  })
)

/** Die offenen Pull Requests, die neuesten zuerst; `undefined` ohne `gh`, Anmeldung oder Netz. */
export async function leseOffene(root: string, basis: string): Promise<OffenerPr[] | undefined> {
  const args = ['pr', 'list', '--state', 'open', '--limit', '200', '--json', 'number,title,body,isDraft,labels']
  const ausgabe = await programm('gh', root, args)
  if (ausgabe === undefined) return undefined
  const gelesen = v.safeParse(v.pipe(v.string(), v.parseJson(), antwort), ausgabe)
  if (!gelesen.success) return undefined
  return gelesen.output
    .map(({ number, title, body, isDraft, labels }) => {
      const worte = labels.map(({ name }) => name).sort()
      const pfade = [...body.matchAll(/[\w./-]+/g)].map(([pfad]) => pfad)
      return {
        pr: number,
        titel: title,
        stufe: worte.find((name) => name.startsWith('stage:'))?.slice(6) ?? '',
        entwurf: isDraft,
        labels: worte,
        vorhaben: angabenAus(body).vorhaben,
        bereiche: bereicheAus(pfade, basis)
      }
    })
    .sort((a, b) => b.pr - a.pr)
}

export async function leseDokumente(root: string) {
  const lies = async (ordner: string) =>
    Promise.all(
      (await namen(join(root, ORDNER, ordner)))
        .filter((name) => name.endsWith('.md'))
        .map(async (name) => ({
          datei: `${ORDNER}/${ordner}/${name}`,
          inhalt: (await text(join(root, ORDNER, ordner, name))) ?? ''
        }))
    )
  const [roadmap, themen, wochen] = await Promise.all([
    text(join(root, ORDNER, 'roadmap.md')),
    lies('themen'),
    lies('wochen')
  ])
  return { roadmap, themen, wochen }
}
