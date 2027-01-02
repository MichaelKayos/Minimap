/**
 * Die Läufe im ganzen Zusammenbau ohne Fenster (workflow-board/77): Der Dienst entsteht, sobald `minimap serve` den Ordner
 * öffnet, nicht erst mit einer Frage, und endet mit dem Kern; in der App lebt er mit dem Fenster.
 */
import { mkdirSync, realpathSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { compose } from '@src/main/app/compose'
import { serveCore } from '@src/main/app/serve-core'
import type * as EnvironmentModule from '@src/main/environment'
import type { EnvironmentServices } from '@src/main/ports/environment-services'
import type { AppWindows } from '@src/main/windows'
import type * as WorkflowModule from '@src/main/workflow'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'
import { service, workflow } from '../workflow/runs/runs-harness'
import { fakeShell, host, parts, run, settle, useComposeFolder } from './compose-fakes'

/** Der echte Auflöser, und je Umgebung, wie viele Dienste der Läufe entstanden sind und leben. */
const seen = vi.hoisted(() => ({ services: undefined as unknown, made: [] as string[], live: 0 }))
vi.mock('@src/main/environment', async (original) => {
  const real = await original<typeof EnvironmentModule>()
  const createEnvironmentServices: typeof real.createEnvironmentServices = (given) => {
    const made = real.createEnvironmentServices(given)
    seen.services = made
    return made
  }
  return { ...real, createEnvironmentServices }
})
vi.mock('@src/main/workflow', async (original) => {
  const real = await original<typeof WorkflowModule>()
  const createEnvironmentRuns: typeof real.createEnvironmentRuns = (given) => {
    const runs = real.createEnvironmentRuns(given)
    return {
      ...runs,
      create(environment) {
        const made = runs.create(environment)
        seen.made.push(environment)
        seen.live++
        return {
          ...made,
          dispose() {
            seen.live--
            made.dispose?.()
          }
        }
      }
    }
  }
  return { ...real, createEnvironmentRuns }
})

useComposeFolder()
beforeEach(() => void Object.assign(seen, { services: undefined, made: [], live: 0 }))

const files = { ...memoryFiles({}), folderAt: async (path: string) => statSync(path).isDirectory() }
const project = () => {
  const path = join(run.folder, 'projekt')
  mkdirSync(path)
  return absolutePath(realpathSync.native(path))
}
const list = (environment: AbsolutePath) =>
  (seen.services as EnvironmentServices).use('workflowRuns', { caller: { kind: 'external' }, environment }, (runs) =>
    runs.list()
  )

it('minimap serve: Der Monitor entsteht mit dem Ordner, stellt Unterbrochenes wieder her und endet mit dem Kern', async () => {
  const folder = project()
  const journal = createWorkflowRuns(jsonWorkflows(createAppData((name) => join(run.folder, name))), folder)
  const definition = { ...workflow([service('eins')]), version: 'v1' }
  expect(journal.start(definition, 'alt', { values: {} })).not.toHaveProperty('reason')
  const channel = { onLine: () => {}, onEnd: () => {}, onSignal: () => {}, say: () => {} }
  const app = serveCore({ ...parts(), files }, fakeShell().shell, channel, [folder])
  onTestFinished(() => app.dispose())
  await vi.waitFor(() => expect(seen).toMatchObject({ made: [folder], live: 1 }))
  const listed = await list(folder)
  if ('reason' in listed) throw new Error(listed.reason)
  expect(listed.items).toMatchObject([{ run: { runId: 'alt' } }])
  expect(listed.items[0]?.run.checkpoints.at(-1)?.state.pending).toMatchObject([{ status: 'unknown' }])
  expect(seen.made).toHaveLength(1)
  app.dispose()
  expect(seen.live).toBe(0)
  expect(await list(folder)).toEqual({ reason: 'environment-not-open' })
})

it('in der App entsteht er mit dem Fenster der Umgebung und endet mit ihm', async () => {
  const folder = project()
  const base = parts()
  let shown: { page: ReturnType<typeof fakePage>; environment: { path: AbsolutePath; name: string } }[] = []
  const app = compose(
    {
      ...base,
      files,
      windows(windowParts: Parameters<typeof base.windows>[0]): AppWindows {
        const windows = base.windows(windowParts)
        return { ...windows, registry: { ...windows.registry, environmentPages: () => shown } }
      }
    },
    fakeShell().shell
  )
  onTestFinished(() => app.dispose())
  await settle()
  expect(seen.made).toEqual([])
  shown = [{ page: fakePage(1), environment: { path: folder, name: 'projekt' } }]
  const opened = host.windowParts.at(-1)?.onEnvironmentOpen?.(folder)
  expect(seen).toMatchObject({ made: [folder], live: 1 })
  shown = []
  opened?.dispose()
  await vi.waitFor(() => expect(seen.live).toBe(0))
})
