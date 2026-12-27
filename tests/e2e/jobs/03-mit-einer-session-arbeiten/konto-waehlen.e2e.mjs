// Job 03 „Mit einer Session arbeiten“, Use Case 13 (job.md): Terminal und Chat im gewählten Konto, mehrere Konten
// nebeneinander in einem Ordner (mehrere-konten/08). Die Ersatz-CLI legt eine Session in die Liste des Kontos, in dessen
// Ordner sie lief (tests/fakes/account-background.ts); der Chat ist je Konto ein Ersatz und nennt dessen Ordner
// (`MINIMAP_E2E_KONTEN=1`, tests/e2e/build/account-chat.ts). Welche Zustände wählbar sind und was sperrt, prüft
// tests/unit/renderer/src/components/dialogs/NewSessionDialog.accounts.test.ts.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { accountFolderOf, accountFolderReady, addAccount, dropFolder } from '../../support/accounts.mjs'
import { byRole, e2eRoot, expect, inPage, keys, Key, page, restartApp, test } from '../../support/harness.mjs'
import { openProject } from '../../support/session-tree.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { agentsFile, restoreAgents } from '../../support/start-state.mjs'
import { terminalInput, tileOf } from './ausgangslage.mjs'

const profile = join(e2eRoot, 'profile')
const journal = join(profile, 'konten-native-sessions.json')
const work = accountFolderOf('arbeit')
const customer = accountFolderOf('kunde')

const dialog = () => byRole('dialog', 'Neue Session')
const field = (caption) => dialog().getByRole('combobox', { name: new RegExp(`^${caption}`) })
const button = (name) => byRole('button', name, dialog())
// ohne Namen: xterm.js zeichnet die Ausgabe in Zeilen ohne Rolle.
const loginText = () => inPage(() => document.querySelector('.login-terminal .xterm-rows')?.textContent ?? '')

async function openDialog() {
  await byRole('button', 'Mit Optionen').click()
  await expect(field('Konto')).toBeVisible()
}
/** Ein Start im Terminal; diesen Auftrag nimmt die Ersatz-CLI sofort an. */
async function startTerminal(name) {
  await byRole('textbox', /^Name/, dialog()).fill(name)
  await byRole('textbox', /^Erste Nachricht/, dialog()).fill('Konto-Ersatz')
  await button(/^Starten/).click()
  await expect(terminalInput()).toBeAttached()
}
const namesIn = async (file) => JSON.parse(await readFile(file, 'utf8')).map(({ name }) => name)

test.describe('Mit einer Session arbeiten › In einem gewählten Konto starten', () => {
  test.beforeEach(async () => {
    // Lief der Fall „Erster Start ohne claude“ nicht, fehlt `claude` noch; der Fall startet die App danach neu.
    await rm(join(e2eRoot, 'claude-fehlt'), { force: true })
    await Promise.all([work, customer].map(dropFolder))
  })
  test.afterEach(async () => {
    await restartApp({
      whileClosed: async () => {
        for (const name of ['accounts.json', 'session-accounts.json', 'konten-layouts.json'])
          await rm(join(profile, name), { force: true })
        await rm(journal, { force: true })
        await Promise.all([work, customer].map(dropFolder))
        await restoreAgents()
      }
    })
  })

  // 1. Drei Konten: „Claude“, „E2E Arbeit“ und das abgemeldete „E2E Kunde“, Umgebung Nordlicht öffnen, „Mit Optionen“ → „Konto“ steht auf „Claude“, alle drei stehen zur Wahl.
  // 2. „E2E Arbeit“, Name „Im Arbeitskonto“, „Starten“ → das Terminal der Session; sie läuft im Ordner dieses Kontos.
  // 3. Zurück ins Raster, „Mit Optionen“ → „Konto“ steht wieder auf „Claude“; „Im ersten Konto“ starten → das Terminal.
  // 4. Zurück ins Raster → beide Kacheln nebeneinander, jede nennt ihr Konto.
  // 5. „Mit Optionen“, Session-Art „Chat“, „E2E Kunde“, eine Nachricht → der Knopf heißt „Anmelden …“.
  // 6. „Anmelden …“, „Abo“ → die CLI fragt im Dialog nach dem Code.
  // 7. Code, Enter → der Chat startet mit der Nachricht im Konto „E2E Kunde“.
  test('Terminal und Chat laufen nebeneinander in drei Konten; ein abgemeldetes meldet sich im Dialog an', async () => {
    let customerId = ''

    await test.step('„Mit Optionen“: „Konto“ steht auf „Claude“, drei Konten zur Wahl', async () => {
      await accountFolderReady(work)
      await accountFolderReady(customer, { signedOut: true })
      await restartApp({ env: { MINIMAP_E2E_KONTEN: '1' } })
      await openProject()
      expect(await addAccount('E2E Arbeit', work)).toHaveProperty('account')
      const added = await addAccount('E2E Kunde', customer)
      expect(added).toHaveProperty('account')
      customerId = 'account' in added ? added.account.id : ''
      await openDialog()
      await expect(field('Konto')).toHaveValue('claude')
      await expect(field('Konto').getByRole('option')).toHaveText(['Claude', 'E2E Arbeit', 'E2E Kunde · abgemeldet'])
    })

    await test.step('„E2E Arbeit“ wählen, „Starten“: die Session läuft in diesem Konto', async () => {
      await field('Konto').selectOption({ label: 'E2E Arbeit' })
      await startTerminal('Im Arbeitskonto')
      expect(await namesIn(join(work, 'e2e-agents.json'))).toEqual(['Im Arbeitskonto'])
      expect(await namesIn(agentsFile)).not.toContain('Im Arbeitskonto')
    })

    await test.step('Der nächste Dialog steht wieder auf „Claude“ und startet dort', async () => {
      await backToGrid()
      await openDialog()
      await expect(field('Konto')).toHaveValue('claude')
      await startTerminal('Im ersten Konto')
      expect(await namesIn(agentsFile)).toContain('Im ersten Konto')
    })

    await test.step('Beide Kacheln stehen nebeneinander und nennen ihr Konto', async () => {
      await backToGrid()
      await expect(tileOf('Im Arbeitskonto')).toContainText('Claude · E2E Arbeit')
      await expect(tileOf('Im ersten Konto')).toBeVisible()
      await expect(tileOf('Im ersten Konto')).not.toContainText('E2E Arbeit')
    })

    await test.step('Chat im abgemeldeten Konto: der Knopf heißt „Anmelden …“', async () => {
      await openDialog()
      await field('Session-Art').selectOption({ label: 'Chat' })
      await field('Konto').selectOption({ label: 'E2E Kunde · abgemeldet' })
      await byRole('textbox', /^Erste Nachricht/, dialog()).fill('Bitte prüfen')
      await expect(button(/^Anmelden …/)).toBeEnabled()
    })

    await test.step('„Anmelden …“, „Abo“: die CLI fragt im Dialog nach dem Code', async () => {
      await button(/^Anmelden …/).click()
      await button('Abo').click()
      await expect.poll(loginText).toContain('mit dem Abo. Code:')
    })

    await test.step('Nach dem Code startet der Chat mit der Nachricht in diesem Konto', async () => {
      await keys('e2e-code')
      await keys(Key.Enter)
      await expect(dialog()).not.toBeAttached()
      await expect(page().getByRole('article', { name: 'Du' })).toContainText('Bitte prüfen')
      await expect(page().getByRole('article', { name: 'Claude Code' })).toContainText('Antwort aus claude-e2e-kunde')
      const { entries } = JSON.parse(await readFile(journal, 'utf8'))
      expect(entries.map(({ conversation }) => conversation.snapshot.providerId)).toEqual([customerId])
    })
  })
})
