import { selectInboxMessages, showInbox } from './inbox-fixture.mjs'
import { expect, find } from './harness.mjs'

// Nur das neu eingerichtete Profil im isolierten Projekt ausdrücklich freigeben.
// Dieselbe Oberfläche wie bei der ersten Einrichtung verwenden: „Rollen prüfen“ führt seit app-rahmen/87 zur Seite
// Einstellungen, Inbox › Kommunikation; danach zurück in die Inbox.
export async function approveInboxRole(id) {
  await find('[data-review-roles]').click()
  const profile = find(`[data-role-id="${id}"]`)
  await profile.locator('summary').click()
  const accept = profile.locator('[data-accept-role]')
  await expect(accept).toBeDisabled()
  await profile.getByRole('checkbox').check()
  await accept.click()
  await expect(profile).not.toBeAttached()
  await expect(find('.inbox-access [role="alert"]')).toHaveCount(0)
  await showInbox()
  await selectInboxMessages()
}
