/**
 * `events.subscribe` gegen den Kern ohne Fenster (agenten-zugriff/42): Der Kern folgt dem Board der offenen Umgebung selbst
 * (workflow-board/71, 77), darum meldet er `ticket.*`, auch wenn kein Fenster es liest.
 */
import { expect, it } from 'vitest'
import { started, useComposeFolder } from './compose-fakes'
import { project, serveFolders } from './serve-core.board.testutil'

useComposeFolder()

const TICKET = '.scratch/terminal/issues/04-grundlage.md'

it('ein Client-Token abonniert die Ereignisse seines Ordners: Ein geändertes Ticket kommt an, ein fremdes nicht', async () => {
  const folders = [project(), project()] as const
  const { ask, follow } = await serveFolders(folders)
  const change = async (folder: string, status: string) => {
    const { result } = await ask(folder, ['board', 'show', '--feature', 'terminal'])
    const card = (result['tickets'] as { ticket: string; revision: string }[]).find(({ ticket }) => ticket === TICKET)!
    const args = ['--ticket', TICKET, '--revision', card.revision, '--status', status]
    expect(await ask(folder, ['board', 'move-ticket', ...args])).toMatchObject({ ok: true })
  }
  const events = follow(folders[0], ['events', 'subscribe'])
  await events.next(1)
  await change(folders[1], 'needs-info')
  await change(folders[0], 'ready-for-human')
  const { result } = await events.next(2)
  expect(JSON.stringify(result)).toContain(TICKET)
  expect(JSON.stringify(result)).toMatch(/ticket\.(changed|moved)/)
  await events.stop()
  const seen = JSON.stringify(events.lines)
  expect(seen).not.toContain(folders[1])
  expect(started.order).not.toContain('fenster.start')
})

it('events.list und events.describe antworten der CLI nach derselben Gliederung, ohne Fenster (agenten-zugriff/79)', async () => {
  const folder = project()
  const { ask } = await serveFolders([folder])
  const { result } = await ask(folder, ['events', 'list', '--group', 'work', '--use', 'subscribe'])
  const areas = (result['groups'] as { areas: { area: string }[] }[]).flatMap((one) =>
    one.areas.map(({ area }) => area)
  )
  expect(areas).toEqual(['canvas', 'epic', 'feature', 'inbox', 'ticket'])
  const moved = await ask(folder, ['events', 'describe', '--name', 'ticket.moved'])
  expect(moved).toMatchObject({ ok: true, result: { owner: 'core', group: 'work', area: 'ticket' } })
  expect(await ask(folder, ['events', 'describe', '--name', 'gibt.es-nicht'])).toMatchObject({ reason: 'not-found' })
})
