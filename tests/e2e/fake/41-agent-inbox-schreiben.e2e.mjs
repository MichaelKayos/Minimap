import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, test } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project } from './support/shared.mjs'

const profile = `---
schema_version: 1
id: inbox-e2e-reviewer
name: Prüfer
activation: manual
allowed_targets: [human:owner]
---
`

nordlicht(({ openProject }) => {
  test('legt einen Chat an, sendet, archiviert und löscht ihn nach Bestätigung', async () => {
    const agents = join(project, '.minimap', 'agents')
    const profilePath = join(agents, 'inbox-e2e-reviewer.md')
    await mkdir(agents, { recursive: true })
    await writeFile(profilePath, profile)
    try {
      await openProject()
      await find('button.view-row*=Inbox').click()
      await find('.inbox button=Neuer Chat').click()
      await expect(find('.new-inbox-chat .participant*=Prüfer')).toBeVisible()
      await find('.new-inbox-chat .participant*=Prüfer').locator('input').check()
      await find('.new-inbox-chat textarea').fill('Erste Frage')
      await find('.new-inbox-chat button=Senden').click()
      await expect(find('.chat-item*=Erste Frage')).toBeVisible()
      await find('.chat-ignore-question button*=Abbrechen').click()
      await find('.composer textarea').fill('Zweite Frage')
      await find('.composer button*=Senden').click()
      await expect(find('.timeline*=Zweite Frage')).toBeVisible()
      await find('.chat-actions button[aria-label="Weitere Aktionen"]').click()
      await find('.chat-menu button=Archivieren …').click()
      await find('.chat-archive-question button=Archivieren').click()
      await find('.filter-options button*=Archiv').click()
      await expect(find('.chat-item*=Erste Frage')).toBeVisible()
      await find('.archive-actions button=Löschen …').click()
      await find('.chat-delete-question button=Endgültig löschen').click()
      await expect(find('.chat-item*=Erste Frage')).not.toBeAttached()
    } finally {
      await rm(profilePath, { force: true })
    }
  })
})
