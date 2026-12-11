import { showInbox } from './support/inbox-fixture.mjs'
import { cp, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, find, test } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project } from './support/shared.mjs'

const id = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const fixture = fileURLToPath(new URL(`../../../fixtures/agent-inbox/${id}`, import.meta.url))

nordlicht(({ openProject }) => {
  test('öffnet die Inbox und liest von außen geschriebene Chats ohne Neuladen', async () => {
    const chats = join(project, '.minimap', 'chats')
    const destination = join(chats, id)
    await openProject()
    await showInbox()
    await expect(find('h1=Inbox')).toBeVisible()
    await expect(find('button=Neuer Chat', find('.inbox'))).toBeVisible()
    try {
      await mkdir(chats, { recursive: true })
      await cp(fixture, destination, { recursive: true })
      await expect(find('.chat-item*=Projektübergabe')).toBeVisible()
      await find('.chat-item*=Projektübergabe').click()
      await expect(find('strong=Projektübergabe', find('.message-body'))).toBeVisible()
      await find('button=Details', find('.conversation')).click()
      await expect(find('.thread-details')).toBeVisible()
      await find('.thread-details button[aria-label="Details schließen"]').click()
      await expect(find('.thread-details')).not.toBeAttached()
    } finally {
      await rm(destination, { recursive: true, force: true })
    }
  })
})
