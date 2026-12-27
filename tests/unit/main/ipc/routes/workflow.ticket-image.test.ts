import { workflowStores } from '@tests/fakes/workflow-profile'
import { mkdir, mkdtemp, realpath, rm, truncate, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkflowReader } from '@src/main/workflow/read'
import { workflow } from '@src/shared/contract/workflow'
import { MAX_TICKET_IMAGE_BYTES } from '@src/shared/workflow/model'
import { createImageResources } from '@src/main/page/image-resources'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeWorkflow, type WorkflowParts } from '@src/main/ipc/routes/workflow'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeHarness } from '@tests/support/route-harness'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { createSerially, type BoardState } from '@src/main/workflow/board'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import type { BoardWorktree } from '@src/shared/workflow/worktree-tickets'

describe('Ticketbilder der geltenden Fassung (architecture/48)', () => {
  const KARTE = entryPath('.scratch/board/issues/12-karte.md')
  let environment: AbsolutePath
  let worktree: BoardWorktree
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
    const temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ticket-image-')))
    environment = absolutePath(join(temp, 'app'))
    worktree = {
      path: join(temp, 'app.worktrees', 'board-12'),
      owner: { kind: 'ticket', feature: 'board', number: '12' },
      changed: [],
      committed: []
    }
    for (const [base, marker] of [
      [environment, 1],
      [worktree.path, 2]
    ] as const) {
      await mkdir(join(base, IMAGE, '..'), { recursive: true })
      await writeFile(join(base, KARTE), '# 12: Karte\n\n**Status:** ready-for-agent\n')
      await writeFile(join(base, IMAGE), png(marker))
    }
    return () => rm(temp, { recursive: true, force: true })
  })

  function details(state: BoardState) {
    const page = createFakeWebContents()
    const registry = { environmentOf: () => ({ path: environment, name: 'Projekt' }) }
    const { scopeOf } = createConnectionScopes(() => undefined)
    const images = createImageResources({ files: environmentFiles, scopeOf, registry, rootsOf: () => [worktree.path] })
    const parts = {
      ...workflowStores(),
      files: environmentFiles,
      board: { state },
      registry,
      images,
      scopeOf
    } as unknown as WorkflowParts
    const route = routeHarness<Page>((router) => routeWorkflow(router, parts))
    const load = async (ticket: string) => {
      const file = await route.call(workflow.ticketImage, { ticket, src: 'assets/12-karte-1.png' }, asContents(page))
      expect(file).toEqual({ kind: 'image', url: expect.stringMatching(/^minimap-image:/) })
      return file.kind === 'image' ? file.url : ''
    }
    const release = (url: string) => route.send(workflow.releaseTicketImage, url, asContents(page))
    return { load, release, respond: images.respond }
  }

  async function imageOf(state: BoardState, ticket: string) {
    const { load, respond } = details(state)
    return (await respond(await load(ticket))).body?.at(-1)
  }

  it('gibt mit der alten Adresse kein Bild einer anderen Fassung heraus, auch bei weiter aktivem Worktree', async () => {
    const active: BoardWorktree[] = [worktree]
    const { load, release, respond } = details(boardOf(active))
    const url = await load(KARTE)
    active.pop()
    expect(await respond(url)).toEqual({ status: 404 })
    const main = await load(KARTE)
    expect((await respond(main)).body?.at(-1)).toBe(1)
    release(main)
    expect(await respond(main)).toEqual({ status: 404 })
  })

  it('prüft auch beim Laden des Ticketbildes die kleinere Grenze und den erlaubten Inhalt', async () => {
    const { load, respond } = details(boardOf([]))
    const url = await load(KARTE)
    await truncate(join(environment, IMAGE), MAX_TICKET_IMAGE_BYTES + 1)
    expect(await respond(url)).toEqual({ status: 404 })
    await writeFile(join(environment, IMAGE), '<svg/>')
    expect(await respond(url)).toEqual({ status: 404 })
  })

  it('gilt die Fassung im Worktree, kommt das Bild aus ihrem Ordner', async () => {
    expect(await imageOf(boardOf([worktree]), KARTE)).toBe(2)
  })

  it('gilt der Hauptordner, kommt es von dort', async () => {
    expect(await imageOf(boardOf([]), KARTE)).toBe(1)
    expect(await imageOf({ readWorkflow: createWorkflowReader(), serially: createSerially() }, KARTE)).toBe(1)
  })
})
