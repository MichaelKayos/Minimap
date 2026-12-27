// Job 09 „Agenten koordinieren“, Use Case 9 (job.md). Die Profile schreibt Minimap nach `.minimap/agents/`;
// ein ungültiges kommt von außen dazu.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { agentRoot, useStartState, inboxNav, openInbox } from './ausgangslage.mjs'

// Der Dialog heißt wie sein Schritt („Agenten“, „Agent anlegen“, der Name des Agenten); fest ist nur der Bezug.
const dialog = () => find('dialog[aria-labelledby="inbox-profile-title"]')
const row = (text) => dialog().getByRole('listitem').filter({ hasText: text }).first()
const field = (label) => dialog().getByLabel(label, { exact: true })

async function createProfile(name) {
  await byRole('button', 'Agent anlegen', dialog()).click()
  await field('Name').fill(name)
  // ohne Namen: Das Label „Aktivierung“ umschließt die Auswahl, sein Name enthält auch die Optionen.
  await dialog().locator('select[name=agent-activation]').selectOption('addressed')
  await byRole('button', 'Profil bearbeiten', dialog()).click()
}

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Agenten einrichten', () => {
    useStartState()

    test('Die neuen Agenten liegen als Profile in .minimap/agents, und die Umbenennung behält die ID', async () => {
      await test.step('Umgebung Nordlicht öffnen, Inbox, Reiter „Agenten“', async () => {
        await openProject()
        await openInbox()
        await byRole('button', 'Agenten', inboxNav()).click()
        await expect(byRole('button', 'Agenten', inboxNav())).toHaveAttribute('aria-current', 'page')
      })

      await test.step('„Profile verwalten“', async () => {
        await byRole('button', 'Profile verwalten').click()
        await expect(byRole('heading', 'Agenten', dialog())).toBeVisible()
      })

      await test.step('„Agent anlegen“: „E2E Prüfer“, bei Adressierung', async () => {
        await createProfile('E2E Prüfer')
        await expect(field('ID')).toHaveValue('e2e-pruefer')
      })

      await test.step('„Speichern“', async () => {
        await byRole('button', 'Speichern', dialog()).click()
        await expect(row('E2E Prüfer')).toContainText('bei Adressierung')
      })

      await test.step('„Agent anlegen“: „E2E Autor“, „Speichern“', async () => {
        await createProfile('E2E Autor')
        await byRole('button', 'Speichern', dialog()).click()
        await expect(row('E2E Autor')).toBeVisible()
      })

      await test.step('Ein Profil einer unbekannten Version kommt von außen dazu', async () => {
        await writeFile(join(agentRoot, 'e2e-ungueltig.md'), '---\nschema_version: 99\n---\n')
        await expect(row('e2e-ungueltig')).toContainText('Unbekannte Profilversion')
      })

      await test.step('„E2E Prüfer“ bearbeiten', async () => {
        await byRole('button', 'Bearbeiten', row('E2E Prüfer')).click()
        await expect(field('ID')).toHaveValue('e2e-pruefer')
      })

      await test.step('Name „E2E Redaktion“, manuell, schreibt an „E2E Autor“, speichern und freigeben', async () => {
        await field('Name').fill('E2E Redaktion')
        await dialog().getByRole('radio', { name: 'manuell', exact: true }).check()
        await dialog().locator('[name=communication]').selectOption('selected')
        await dialog().getByRole('checkbox', { name: 'E2E Autor', exact: true }).check()
        await byRole('button', 'Speichern', dialog()).click()
        await byRole('button', 'Freigeben und speichern', dialog()).click()
        await expect(row('E2E Redaktion')).toContainText('manuell')
      })

      await test.step('e2e-pruefer.md: neuer Name, dieselbe ID, manuell, schreibt an E2E Autor', async () => {
        const text = await readFile(join(agentRoot, 'e2e-pruefer.md'), 'utf8')
        expect(
          ['id: e2e-pruefer', 'name: E2E Redaktion', 'activation: manual', 'agent:e2e-autor'].every((part) =>
            text.includes(part)
          )
        ).toBe(true)
      })
    })
  })
})
