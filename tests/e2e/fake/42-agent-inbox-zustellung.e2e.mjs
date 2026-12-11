import { showInbox } from './support/inbox-fixture.mjs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, test, waitUntil } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project } from './support/shared.mjs'

const agent = 'E2E Zusteller'
const profiles = join(project, '.minimap', 'agents')
const chats = join(project, '.minimap', 'chats')
const profile = join(profiles, 'e2e-zusteller.md')
const threadId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

async function sendChat(text) {
  const ignoreOffered = await inPage(async () => {
    const current = await window.minimap.inbox.list()
    return !current.threads.length && (await window.minimap.inbox.ignoreOffered())
  })
  await find('button=Neuer Chat', find('.inbox')).click()
  await find(`.participant*=${agent}`, find('.new-inbox-chat')).locator('input').check()
  await find('.new-inbox-chat textarea').fill(text)
  await find('button=Senden', find('.new-inbox-chat')).click()
  await expect(find(`.chat-item*=${text}`)).toBeVisible()
  const ignore = find('.chat-ignore-question')
  if (ignoreOffered) await find('button*=Abbrechen', ignore).click()
  await find(`.chat-item*=${text}`).click()
  return find('.conversation .delivery-button').first()
}

nordlicht(({ openProject }) => {
  test('sendet einen Turn, wiederholt einen Fehler und stoppt die gewählte Zustellung', async () => {
    test.setTimeout(75_000)
    await mkdir(profiles, { recursive: true })
    await mkdir(chats, { recursive: true })
    const before = new Set(await readdir(chats))
    await writeFile(
      profile,
      [
        '---',
        'schema_version: 1',
        'id: e2e-zusteller',
        `name: ${agent}`,
        'activation: addressed',
        'allowed_targets: [human:owner]',
        '---',
        ''
      ].join('\n')
    )

    try {
      await openProject()
      await showInbox()
      await waitUntil(() => inPage(async () => (await window.minimap.inbox.list()).baseline > 0))
      const replied = await sendChat('INBOX_REPLY')
      await expect(replied).toContainText('erledigt')
      await expect(find('.message-body*=Antwort der Ersatz-CLI')).toBeVisible()

      const failed = await sendChat('INBOX_RETRY')
      await expect(failed).toContainText('gescheitert')
      await failed.click()
      const details = find('.inbox-delivery-dialog')
      await find('button=Erneut ausführen', details).click()
      await expect(find('tbody tr', details)).toContainText('erledigt')
      await details.getByRole('button', { name: 'Schließen', exact: true }).last().click()

      const running = await sendChat('INBOX_WAIT')
      await expect(running).toContainText('in Arbeit')
      await running.click()
      await find('button=Stoppen', details).click()
      await expect(find('tbody tr', details)).toContainText('abgebrochen')
    } finally {
      await rm(profile, { force: true })
      const after = await readdir(chats)
      for (const id of after) {
        if (threadId.test(id) && !before.has(id)) await rm(join(chats, id), { recursive: true, force: true })
      }
    }
  })
})
