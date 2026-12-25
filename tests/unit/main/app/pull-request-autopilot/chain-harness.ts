/** Die drei Vorlagen nebeneinander über dem gestellten Rechner (workflows/77), mit den Handgriffen ihrer Tests. */
import { expect, vi } from 'vitest'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { autopilotTemplates } from '@src/shared/plugins/pull-requests/autopilots'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { readDecisionId } from '@src/shared/workflows/decision'
import { labels } from '@tests/fakes/watched-pulls'
import { setUp } from './harness'

export const MINUTE = 60_000
const definitions = autopilotTemplates('de', catalogueTexts('de')).map(({ id, definition }) => ({
  ...definition,
  id,
  version: 'v1'
}))
export const only = (id: string) => definitions.filter((one) => one.id === id)

export async function chain(options: Parameters<typeof setUp>[0] = {}) {
  const app = await setUp({ definitions, ...options })
  const { world, read, tick, runs, start } = app
  // Das Journal nennt den jüngsten Lauf zuerst.
  const run = (id: string) => runs().find(({ definition }) => definition.id === id)
  const state = (id: string) => run(id)?.checkpoints.at(-1)?.state
  const question = (id: string) => state(id)?.pending[0]?.questionId
  /** Der Lauf hat seinen Auftrag gesendet und prüft jetzt selbst. */
  async function sent(id: string, count: number) {
    await vi.waitFor(async () => {
      await tick()
      expect(start).toHaveBeenCalledTimes(count)
    })
    await vi.waitFor(() => expect(question(id)).toBeDefined())
    world.session = 'working'
  }
  /** Die Session ist fertig; danach findet Minimap diesen Stand auf GitHub. */
  async function rests(...pulls: WatchedPull[]) {
    world.session = 'resting'
    await read(...pulls)
    await tick()
    vi.setSystemTime(Date.now() + 2 * MINUTE)
    await read(...pulls)
    await tick()
  }
  const ends = (id: string) => vi.waitFor(() => expect(state(id)?.status).toBe('completed'))
  const needsYou = (id: string) => readDecisionId(question(id) ?? '') !== undefined
  return { ...app, run, state, sent, rests, ends, needsYou, ids: () => runs().map(({ definition }) => definition.id) }
}
export const dev = labels('ready-for-dev')
export const done = () => ({ labels: labels('ready-for-dev', 'done'), labeledAt: new Map([['done', Date.now()]]) })
