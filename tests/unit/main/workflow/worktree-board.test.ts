import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '../../../../src/main/workflow/read'
import { readTicketImage } from '../../../../src/main/workflow/images'
import { copyOfTicket, readBoard, ticketCopy } from '../../../../src/main/workflow/worktree-board'
import { createSerially, type BoardState } from '../../../../src/main/workflow/write-queue'
import { createTicket, updateTicket } from '../../../../src/main/workflow/write-ticket'
import { setFeatureSunset } from '../../../../src/main/workflow/write-sunset'
import { defaultConfig } from '../../../../src/shared/workflow/config'
import { memoryFiles } from '../../../fakes/memory-files'
import type { BoardWorktree } from '../../../../src/shared/workflow/worktree-tickets'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const log = { error: () => undefined }
const ticketText = (title: string, checked = ' '): string =>
  `# ${title}\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [${checked}] a\n\n## Comments\n`

const KARTE = '.scratch/board/issues/12-karte.md'
const LISTE = '.scratch/board/issues/13-liste.md'
const NEU = '.scratch/board/issues/15-neu.md'

let temp: string
let environment: string
let worktree: BoardWorktree
let counter = 0

beforeAll(async () => {
  temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-worktree-board-')))
})
afterAll(() => rm(temp, { recursive: true, force: true }))

beforeEach(async () => {
  counter++
  environment = join(temp, `app-${counter}`)
  worktree = {
    path: join(temp, `app-${counter}.worktrees`, 'board-12'),
    owner: { kind: 'ticket', feature: 'board', number: '12' },
    changed: [],
    committed: []
  }
  for (const base of [environment, worktree.path]) {
    await put(base, '.scratch/board/spec.md', '# Board\n')
    await put(base, KARTE, ticketText('12: Karte'))
    await put(base, LISTE, ticketText('13: Liste'))
  }
})

async function put(base: string, path: string, text: string): Promise<void> {
  await mkdir(join(base, path, '..'), { recursive: true })
  await writeFile(join(base, path), text)
}

const text = (base: string, path: string): Promise<string> => readFile(join(base, path), 'utf8')

describe('Das Board liest die Worktrees (worktree-management/12)', () => {
  it('zeigt die Fassung des Worktrees seines Tickets und darin neue Tickets, die übrigen aus dem Hauptordner', async () => {
    await put(worktree.path, KARTE, ticketText('12: Karte im Worktree'))
    await put(worktree.path, LISTE, ticketText('13: Alte Liste'))
    await put(worktree.path, NEU, ticketText('15: Neu'))
    await put(environment, LISTE, ticketText('13: Liste verschoben'))
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [worktree], log)
    expect(snapshot.tickets.map(({ title, worktree: from }) => [title, from])).toEqual([
      ['Karte im Worktree', worktree.path],
      ['Liste verschoben', undefined],
      ['Neu', worktree.path]
    ])
  })

  it('ohne aktive Worktrees nur der Hauptordner', async () => {
    await put(worktree.path, NEU, ticketText('15: Neu'))
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [], log)
    expect(snapshot.tickets.map(({ title, worktree: from }) => [title, from])).toEqual([
      ['Karte', undefined],
      ['Liste', undefined]
    ])
  })

  it('gibt bei unverändertem Worktree dieselben Ticket-Objekte zurück (workflow-board/54)', async () => {
    // Im Speicher hat jede Datei gleich ihren Stempel; Hauptordner und Worktree lesen dieselben Dateien.
    const files = memoryFiles({ '.scratch/board/spec.md': '# Board\n', [KARTE]: ticketText('12: Karte') })
    const read = createWorkflowReader()
    const first = await readBoard(read, files, '/app', '.scratch', [worktree], log)
    const second = await readBoard(read, files, '/app', '.scratch', [worktree], log)
    expect(second.tickets[0]).toBe(first.tickets[0])
    expect(second.tickets[0]!.worktree).toBe(worktree.path)
  })

  it('ein Worktree, den es nicht gibt, ändert nichts', async () => {
    const gone: BoardWorktree = { path: join(temp, 'weg'), owner: { kind: 'none' }, changed: [], committed: [] }
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [gone], log)
    expect(snapshot.tickets.every(({ worktree: from }) => from === undefined)).toBe(true)
  })
})

describe('Ziel des Schreibens (worktree-management/12)', () => {
  it('das Ticket des Worktrees dort, ein anderes und eines ohne Worktree im Hauptordner', async () => {
    expect(await ticketCopy(environmentFiles, environment, KARTE, [worktree])).toBe(worktree.path)
    expect(await ticketCopy(environmentFiles, environment, LISTE, [worktree])).toBeUndefined()
    expect(await ticketCopy(environmentFiles, environment, KARTE, [])).toBeUndefined()
  })

  it('ein nur im Worktree angelegtes Ticket dort', async () => {
    await put(worktree.path, NEU, ticketText('15: Neu'))
    expect(await ticketCopy(environmentFiles, environment, NEU, [worktree])).toBe(worktree.path)
  })

  it('Abhaken an einem Ticket des Worktrees schreibt in dessen Datei, nicht in den Hauptordner', async () => {
    const board: BoardState = {
      readWorkflow: createWorkflowReader(),
      serially: createSerially(),
      worktreesOf: () => [worktree]
    }
    const shown = await readBoard(board.readWorkflow, environmentFiles, environment, '.scratch', [worktree], log)
    const card = shown.tickets.find(({ path }) => path === KARTE)!
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      KARTE,
      card.hash,
      { kind: 'criterion', index: 0, label: 'a', checked: true },
      'de'
    )
    expect(result.kind).toBe('saved')
    expect(result.kind === 'saved' && result.ticket.worktree).toBe(worktree.path)
    expect(await text(worktree.path, KARTE)).toBe(ticketText('12: Karte', 'x'))
    expect(await text(environment, KARTE)).toBe(ticketText('12: Karte'))
  })

  it('ist der Worktree nicht mehr aktiv, schreibt die App wieder in den Hauptordner', async () => {
    const board: BoardState = {
      readWorkflow: createWorkflowReader(),
      serially: createSerially(),
      worktreesOf: () => []
    }
    const shown = await readBoard(board.readWorkflow, environmentFiles, environment, '.scratch', [], log)
    const card = shown.tickets.find(({ path }) => path === KARTE)!
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      KARTE,
      card.hash,
      { kind: 'criterion', index: 0, label: 'a', checked: true },
      'de'
    )
    expect(result.kind).toBe('saved')
    expect(await text(environment, KARTE)).toBe(ticketText('12: Karte', 'x'))
    expect(await text(worktree.path, KARTE)).toBe(ticketText('12: Karte'))
  })

  it('zeigte die Karte eine andere Fassung, endet es mit `changed` und der Fassung aus dem Worktree', async () => {
    await put(worktree.path, KARTE, ticketText('12: Karte im Worktree'))
    const board: BoardState = {
      readWorkflow: createWorkflowReader(),
      serially: createSerially(),
      worktreesOf: () => [worktree]
    }
    // Der Stand des Hauptordners, etwa von vor dem Anlegen des Worktrees.
    const stale = await readBoard(board.readWorkflow, environmentFiles, environment, '.scratch', [], log)
    const card = stale.tickets.find(({ path }) => path === KARTE)!
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      KARTE,
      card.hash,
      { kind: 'criterion', index: 0, label: 'a', checked: true },
      'de'
    )
    expect(result.kind).toBe('changed')
    expect(result.kind === 'changed' && [result.ticket?.title, result.ticket?.worktree]).toEqual([
      'Karte im Worktree',
      worktree.path
    ])
    expect(await text(environment, KARTE)).toBe(ticketText('12: Karte'))
  })

  it('zählt beim Schließen die Fassung eines Blockers aus seinem Worktree, wie die Karten', async () => {
    await put(
      environment,
      LISTE,
      '# 13: Liste\n\n**Blocked by:** 12\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [x] a\n'
    )
    await put(worktree.path, KARTE, '# 12: Karte\n\n**Status:** resolved\n')
    const board: BoardState = {
      readWorkflow: createWorkflowReader(),
      serially: createSerially(),
      worktreesOf: () => [worktree]
    }
    const shown = await readBoard(board.readWorkflow, environmentFiles, environment, '.scratch', [worktree], log)
    const card = shown.tickets.find(({ path }) => path === LISTE)!
    const close = () =>
      updateTicket(board, environmentFiles, environment, config, LISTE, card.hash, { kind: 'resolve' }, 'de')
    expect((await close()).kind).toBe('saved')
  })

  it('ohne den Worktree bleibt der Blocker offen', async () => {
    await put(
      environment,
      LISTE,
      '# 13: Liste\n\n**Blocked by:** 12\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [x] a\n'
    )
    await put(worktree.path, KARTE, '# 12: Karte\n\n**Status:** resolved\n')
    const board: BoardState = {
      readWorkflow: createWorkflowReader(),
      serially: createSerially(),
      worktreesOf: () => []
    }
    const shown = await readBoard(board.readWorkflow, environmentFiles, environment, '.scratch', [], log)
    const card = shown.tickets.find(({ path }) => path === LISTE)!
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      LISTE,
      card.hash,
      { kind: 'resolve' },
      'de'
    )
    expect(result).toEqual({ kind: 'refused', reason: 'blocked' })
  })
})

describe('Der Worktree eines Features spricht nur für dort geänderte Tickets (worktree-management/12)', () => {
  /**
   * Der Worktree des Features `board`, angelegt mit Kopien der Tickets; `changed` wie aus `git status`,
   * `committed` wie aus `git diff --name-only <basis>...<branch>`.
   */
  const featureWorktree = (changed: string[] = [], committed: string[] = []): BoardWorktree => ({
    path: worktree.path,
    owner: { kind: 'feature', feature: 'board' },
    changed,
    committed
  })
  const boardOf = (worktrees: BoardWorktree[]): BoardState => ({
    readWorkflow: createWorkflowReader(),
    serially: createSerially(),
    worktreesOf: () => worktrees
  })

  it('eine alte Kopie (der Hauptordner ging weiter) verdrängt weder Karte noch Ziel des Schreibens', async () => {
    // Der Worktree des Tickets wurde zusammengeführt; im Hauptordner steht der neue Stand, im Feature-Worktree der alte.
    await put(environment, LISTE, ticketText('13: Liste nach dem Merge'))
    const feature = featureWorktree()
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [feature], log)
    expect(snapshot.tickets.map(({ title, worktree: from }) => [title, from])).toEqual([
      ['Karte', undefined],
      ['Liste nach dem Merge', undefined]
    ])
    expect(await ticketCopy(environmentFiles, environment, LISTE, [feature])).toBeUndefined()
  })

  it('Verschieben aus dem Hauptordner landet im Hauptordner und lässt den Worktree sauber', async () => {
    const board = boardOf([featureWorktree()])
    const shown = await readBoard(
      board.readWorkflow,
      environmentFiles,
      environment,
      '.scratch',
      [featureWorktree()],
      log
    )
    const card = shown.tickets.find(({ path }) => path === LISTE)!
    const result = await updateTicket(
      board,
      environmentFiles,
      environment,
      config,
      LISTE,
      card.hash,
      { kind: 'criterion', index: 0, label: 'a', checked: true },
      'de'
    )
    expect(result.kind).toBe('saved')
    expect(await text(environment, LISTE)).toBe(ticketText('13: Liste', 'x'))
    expect(await text(worktree.path, LISTE)).toBe(ticketText('13: Liste'))
  })

  it('ein dort geändertes Ticket, das git status nennt: seine Fassung, und dorthin schreibt die App', async () => {
    await put(worktree.path, LISTE, ticketText('13: Liste im Worktree'))
    const feature = featureWorktree(['.scratch/board/issues/13-liste.md'])
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [feature], log)
    expect(snapshot.tickets.find(({ path }) => path === LISTE)?.worktree).toBe(worktree.path)
    expect(await ticketCopy(environmentFiles, environment, LISTE, [feature])).toBe(worktree.path)
    // Weder in git status noch committet: der Hauptordner.
    expect(await ticketCopy(environmentFiles, environment, LISTE, [featureWorktree()])).toBeUndefined()
  })

  it('ein dort geändertes und schon committetes Ticket: seine Fassung bis zum Merge, und dorthin schreibt die App', async () => {
    await put(worktree.path, LISTE, ticketText('13: Liste im Worktree, committet'))
    const feature = featureWorktree([], [LISTE])
    const snapshot = await readBoard(createWorkflowReader(), environmentFiles, environment, '.scratch', [feature], log)
    expect(snapshot.tickets.find(({ path }) => path === LISTE)).toMatchObject({
      title: 'Liste im Worktree, committet',
      worktree: worktree.path
    })
    expect(await ticketCopy(environmentFiles, environment, LISTE, [feature])).toBe(worktree.path)
  })
})

describe('Einstellen und Anlegen mit Worktrees (worktree-management/12)', () => {
  const boardOf = (worktrees: BoardWorktree[]): BoardState => ({
    readWorkflow: createWorkflowReader(),
    serially: createSerially(),
    worktreesOf: () => worktrees
  })

  it('Einstellen schreibt `wontfix` in die geltende Fassung im Worktree, nicht in den Hauptordner', async () => {
    const result = await setFeatureSunset(
      boardOf([worktree]),
      environmentFiles,
      environment,
      config,
      { feature: 'board', reason: 'alt' },
      'de'
    )
    expect(result.kind).toBe('saved')
    expect(await text(worktree.path, KARTE)).toContain('wontfix')
    expect(await text(environment, KARTE)).toBe(ticketText('12: Karte'))
    expect(await text(environment, LISTE)).toContain('wontfix')
  })

  it('eine neue Nummer ist auch in keinem aktiven Worktree vergeben', async () => {
    await put(worktree.path, NEU, ticketText('15: Neu'))
    const result = await createTicket(
      boardOf([worktree]),
      environmentFiles,
      environment,
      config,
      { feature: 'board', title: 'Noch eins', type: 'task', description: '' },
      'de'
    )
    expect(result).toEqual({ kind: 'created', path: '.scratch/board/issues/16-noch-eins.md' })
    expect((await readdir(join(environment, '.scratch/board/issues'))).sort()).toContain('16-noch-eins.md')
  })
})

describe('Bilder und „Datei öffnen“ meinen die geltende Fassung (worktree-management/12)', () => {
  /** Die ersten Bytes eines PNG: Daran erkennt der Leser ein Bild. */
  const png = (marker: number) =>
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, marker])
  const boardOf = (worktrees: BoardWorktree[]): BoardState => ({
    readWorkflow: createWorkflowReader(),
    serially: createSerially(),
    worktreesOf: () => worktrees
  })
  const IMAGE = '.scratch/board/issues/assets/12-karte-1.png'

  beforeEach(async () => {
    for (const [base, marker] of [
      [environment, 1],
      [worktree.path, 2]
    ] as const) {
      await mkdir(join(base, IMAGE, '..'), { recursive: true })
      await writeFile(join(base, IMAGE), png(marker))
    }
  })

  /** Das Bild aus dem Text des Tickets, aufgelöst gegen den Ordner der geltenden Fassung. */
  async function imageOf(state: BoardState, ticket: string) {
    const base = (await copyOfTicket(state, environmentFiles, environment, ticket)) ?? environment
    const file = await readTicketImage(environmentFiles, base, ticket, 'assets/12-karte-1.png')
    return file.kind === 'image' ? file.data.at(-1) : file.kind
  }

  it('gilt die Fassung im Worktree, kommt das Bild aus ihrem Ordner', async () => {
    expect(await copyOfTicket(boardOf([worktree]), environmentFiles, environment, KARTE)).toBe(worktree.path)
    expect(await imageOf(boardOf([worktree]), KARTE)).toBe(2)
  })

  it('gilt der Hauptordner, kommt es von dort', async () => {
    expect(await copyOfTicket(boardOf([]), environmentFiles, environment, KARTE)).toBeUndefined()
    expect(await imageOf(boardOf([]), KARTE)).toBe(1)
    expect(await imageOf({ readWorkflow: createWorkflowReader(), serially: createSerially() }, KARTE)).toBe(1)
  })

  it('ein Pfad, der hinausführt, meint nie einen Worktree', async () => {
    expect(
      await copyOfTicket(boardOf([worktree]), environmentFiles, environment, '../x/.scratch/board/issues/12-karte.md')
    ).toBeUndefined()
    expect(
      await copyOfTicket(boardOf([worktree]), environmentFiles, environment, '/.scratch/board/issues/12-karte.md')
    ).toBeUndefined()
  })
})
