/** Ein Rechner mit einer Fastlane über alle seine Umgebungen (workflows/88), mit den Handgriffen ihrer Tests. */
import { expect, vi } from 'vitest'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createFastlane } from '@src/main/workflows'
import { haltOf } from '@src/shared/workflows/halt'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { fakeGitHubClaims } from '@tests/fakes/github-claims'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { machine, setUp } from './harness'

export const MINUTE = 60_000
type App = Awaited<ReturnType<typeof setUp>>
type Options = Parameters<typeof setUp>[0]

export const ready = (number: number, ...more: string[]) => pull(number, { labels: labels('ready-for-dev', ...more) })
const fast = (number: number, ...more: string[]) => ready(number, 'fastlane', ...more)
export const lane = Object.assign(fast, {
  /** Umgesetzt: kein Entwurf mehr, die CI ist grün. */
  checked: (number: number) => ({ ...fast(number), draft: false, checks: 'passed' as const })
})

const last = (run: WorkflowRun) => run.checkpoints.at(-1)?.state
/** Was der jüngste Lauf an diesem Pull Request tut. */
export function standing({ runs }: Pick<App, 'runs'>, number: number) {
  const run = runs().find((one) => one.pull?.number === String(number))
  return run && (haltOf(run) ? 'angehalten' : last(run)?.status)
}

export function office() {
  const known = machine()
  const github = fakeGitHubClaims()
  const profile = jsonWorkflows(known.appData)
  let fastlane = createFastlane(profile)
  const apps: App[] = []
  async function open(options: Options = {}) {
    const app = await setUp({ machine: known, github, fastlane, parallel: 3, ...options })
    apps.push(app)
    return app
  }
  async function tick() {
    for (const app of apps) if (!app.world.gone) await app.tick()
  }
  /** Ab und zu ein Takt, bis es so ist. */
  const until = (check: () => void) =>
    vi.waitFor(async () => {
      await tick()
      check()
    })
  return {
    known,
    open,
    tick,
    until,
    overview: () => fastlane.overview(),
    /** Mehrere Takte, in denen sich nichts mehr ändern soll. */
    async settles() {
      for (let count = 0; count < 4; count++) await tick()
    },
    /** Lauf für Lauf: Pull Request und was er tut. */
    stands: (app: App, stands: Record<number, string | undefined>) =>
      until(() => {
        const found = Object.keys(stands).map((number) => [number, standing(app, Number(number))])
        expect(Object.fromEntries(found)).toEqual(stands)
      }),
    /** Die App endet; im Speicher bleibt nichts. */
    quit() {
      for (const app of apps.splice(0)) app.quit()
      fastlane = createFastlane(profile)
    }
  }
}
