/**
 * Eigene Ereignisse der Nutzer-Erweiterungen in `events.list` durch den echten Zusammenbau (agenten-zugriff/79): zwei
 * Projekte, in jedem eine vertraute Erweiterung. Jeder Aufrufer sieht die seines Projekts und nie die des anderen.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { userExtensions } from '@src/shared/contract/user-extensions'
import { fakeShell, run, useComposeFolder } from './compose-fakes'
import { project, serveFolders } from './serve-core.board.testutil'

useComposeFolder()

function withExtension(id: string): string {
  const folder = project()
  const place = join(folder, '.minimap/extensions', id)
  mkdirSync(place, { recursive: true })
  const events = { gezaehlt: { title: 'counted', payload: { ziel: { type: 'id' } } } }
  const rest = { name: id, version: '1.0.0', minAppVersion: '0.1.0', messages: { en: { counted: 'Counted' } } }
  writeFileSync(join(place, 'extension.json'), JSON.stringify({ id, ...rest, events }))
  return folder
}

it('jeder Aufrufer sieht die Ereignisse der Erweiterung seines Projekts, nie die eines anderen', async () => {
  const [one, other] = [withExtension('eins'), withExtension('zwei')]
  const shell = fakeShell()
  const { ask } = await serveFolders([one, other], { shell })
  const shown = async (folder: string) => {
    const { result } = await ask(folder, ['events', 'list', '--group', 'extensions'])
    return (result['groups'] as { areas: { area: string }[] }[]).flatMap(({ areas }) => areas.map(({ area }) => area))
  }
  /** Ein Fenster des Ordners liest die Liste und vertraut ihm. */
  async function trustIn(folder: string) {
    run.project = folder
    const page = { id: 1 }
    const list = async () =>
      (await shell.invoke(userExtensions.list.channel, page)) as {
        id: string
        hash?: string
        state: { kind: string }
      }[]
    const hashes = Object.fromEntries((await list()).map(({ id, hash }) => [id, hash]))
    await shell.invoke(userExtensions.trust.channel, page, { hashes })
    expect((await list()).map(({ state }) => state.kind)).toEqual(['ready'])
  }
  await trustIn(one)
  await trustIn(other)
  expect([await shown(one), await shown(other)]).toEqual([['ext.eins'], ['ext.zwei']])
  const foreign = await ask(one, ['events', 'describe', '--name', 'ext.zwei.gezaehlt'])
  expect(foreign).toMatchObject({ ok: false, reason: 'not-found' })
  expect(await ask(other, ['events', 'describe', '--name', 'ext.zwei.gezaehlt'])).toMatchObject({ ok: true })
})
