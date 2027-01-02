// Job 09, Use Case 10. Das Ersatzkonto läuft ausschließlich in diesem Profil.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import {
  byRole,
  e2eRoot,
  expect,
  inPage,
  page,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows
} from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nativeChats, nativeDraftOf, removeNativeChats } from '../../support/native-chats.mjs'
import { openProject, showSessions } from '../../support/session-tree.mjs'

const entries = () => nativeChats('mail-')
const composer = () => byRole('textbox', /^(Nachricht|Message)$/)
const chief = () => byRole('treeitem', /Chief of Staff/)
const click = (name, within) => byRole('button', name, within).click()
const dialog = (name) => byRole('dialog', name)
const text = (value) => page().getByText(value, { exact: true }).filter({ visible: true }).first()

/** Die fremde Arbeit hat einen eigenen, noch nicht abgeschickten Entwurf. */
async function prepare(english = false) {
  if (english) {
    const known = windows()
    await byRole('button', /Nordlicht/).click()
    await switchTo(
      await waitUntil(() => windows().find((handle) => !known.includes(handle)), { timeoutMsg: 'Nordlicht fehlt' })
    )
    await expect(byRole('button', /Ended \(/)).toBeVisible()
  } else await openProject()
  await inPage(async () => {
    const api = window.minimap.native
    async function open(name) {
      const { value } = await api.open('codex')
      const { sessionId } = value.snapshot
      await api.rename({ sessionId, name })
      return sessionId
    }
    const sessionId = await open('Migration')
    await api.start({
      sessionId,
      commandId: 'migration',
      prompt: 'Migration läuft',
      references: [],
      options: { model: 'm', profile: 'read-only', effort: null }
    })
    await api.saveDraft({
      sessionId,
      previous: null,
      draft: { revision: 'lokal', text: 'Eigener Entwurf', quote: '', references: [], items: [] }
    })
    await open('Chief of Staff')
  })
  await showSessions()
  await chief().click()
  await host.window.resizeContent({ containing: 'Nordlicht' }, english ? 800 : 1200, 740)
  await expect(composer()).toBeVisible()
}

test.describe('Agenten koordinieren › Sessions aus dem Composer befragen', () => {
  test.afterEach(async () => {
    await restartApp()
    await removeNativeChats('mail-')
    await rm(join(e2eRoot, 'profile', 'mail-layouts.json'), { force: true })
  })

  // 1. Chief of Staff öffnen → leeres Eingabefeld.
  // 2. Migration und neue QA auswählen → Vorschau mit beiden Zielen.
  // 3. Council einberufen → Migration wartet, QA antwortet.
  // 4. Erste Auswertung → Zwischenstand.
  // 5. Direktnachricht an QA → Migration beendet ihre Arbeit und antwortet.
  // 6. Empfehlung aktualisieren → beide Stimmen in der Auswertung und im lokalen Journal.
  test('Das Council aus laufender Migration und neuer QA liefert zwei Stimmen im Ausgangschat', async () => {
    await test.step('Chief of Staff im breiten Fenster öffnen', async () => {
      await restartApp({ env: { MINIMAP_E2E_MAIL: '1' } })
      await prepare()
    })
    await test.step('Eine laufende und eine neue Session zur selben Frage auswählen', async () => {
      await composer().fill('Release prüfen')
      // ohne Namen: Im Ribbon gibt es ebenfalls „Sessions“. Hier zählt der Knopf im Composer.
      await click('Sessions', page().locator('form').filter({ has: composer() }))
      await click('Council einberufen', dialog('Sessions'))
      await byRole('option', /Migration/).click()
      await click('Neue Subsession', dialog('Council einberufen'))
      await byRole('textbox', 'Session-Name').fill('QA')
      await click('Zum Entwurf hinzufügen')
      await click('Vorschau')
      const preview = dialog('Council einberufen')
      await expect(preview).toContainText('Migration')
      await expect(preview).toContainText('QA')
    })
    await test.step('Die neue QA antwortet während die Migration arbeitet', async () => {
      await click('Council einberufen', dialog('Council einberufen'))
      await expect(text('Checkout getestet')).toBeVisible()
      await expect(text('Wartet')).toBeVisible()
    })
    await test.step('Mit einer Stimme einen Zwischenstand sichern', async () => {
      await click('Jetzt zusammenführen')
      await expect(text('Freigabe nach Prüfung')).toBeVisible()
    })
    await test.step('QA direkt anschreiben und die verspätete Stimme sehen', async () => {
      await composer().fill('Prüfung abschließen')
      // ohne Namen: Der gleichnamige Eintrag im Ribbon führt zur Übersicht.
      await click('Sessions', page().locator('form').filter({ has: composer() }))
      await click('Nachricht senden', dialog('Sessions'))
      await byRole('option', /QA/).click()
      await click('Vorschau')
      await click('Direkt senden', dialog('Direkt senden'))
      await expect(text('Rollback bestätigt')).toBeVisible()
      await expect(byRole('button', 'Empfehlung aktualisieren')).toBeVisible()
    })
    await test.step('Aktualisierte Empfehlung und beide Auswertungen im Journal prüfen', async () => {
      await click('Empfehlung aktualisieren')
      await expect(text('Beide Freigaben liegen vor')).toBeVisible()
      await expect(byRole('heading', 'Chief of Staff')).toBeVisible()
      const rows = await entries()
      const source = rows.find((item) => item.title === 'Chief of Staff')
      expect(source.mail[0].summaries.map((s) => s.included.length)).toEqual([1, 2])
      expect(
        (
          await nativeDraftOf(
            rows.find((item) => item.title === 'Migration'),
            'mail-'
          )
        ).text
      ).toBe('Eigener Entwurf')
      expect(rows.find((item) => item.title === 'QA').parentLink.sessionId).toBe(source.conversation.snapshot.sessionId)
    })
  })

  // 1. Chief of Staff öffnen → Eingabefeld.
  // 2. Migration einmalig freigeben → zehn Aktionen verfügbar.
  // 3. Sechs Rückfragen versuchen → der sechste Auftrag stößt an die Grenze.
  // 4. Freigabe widerrufen → alle fünf Rückfragen zurückgezogen, Arbeit und Entwürfe erhalten.
  test('Der Widerruf nach dem Limit lässt die laufende Migration und beide Entwürfe unangetastet', async () => {
    await test.step('Chief of Staff im schmalen englischen Fenster öffnen', async () => {
      await restartApp({ env: { MINIMAP_E2E_MAIL: '1', MINIMAP_LANGUAGE: 'en' } })
      await prepare(true)
    })
    await test.step('Nur die Migration als Ziel erlauben', async () => {
      await click('Delegation')
      await byRole('checkbox', /Migration/).check()
      await click('Allow for this session')
      await expect(byRole('button', 'Delegation')).toContainText('10/10')
    })
    await test.step('Fünf wartende Fragen verbrauchen das Budget', async () => {
      await composer().fill('Budget prüfen')
      await composer().press('Enter')
      await expect(text('Versuch 6: rate-limited')).toBeVisible()
      await expect(byRole('button', 'Delegation')).toContainText('0/10')
    })
    await test.step('Widerrufen und die unberührte Arbeit prüfen', async () => {
      await composer().fill('Nächster Auftrag')
      await click('Delegation')
      await click('Revoke')
      await expect(composer()).toHaveValue('Nächster Auftrag')
      await expect(byRole('button', 'Delegation')).toContainText('Off')
      const rows = await entries()
      const target = rows.find((item) => item.title === 'Migration')
      expect((await nativeDraftOf(target, 'mail-')).text).toBe('Eigener Entwurf')
      expect(target.conversation.snapshot.phase).toBe('active')
      expect(target.conversation.history).toHaveLength(1)
      const jobs = rows.find((item) => item.title === 'Chief of Staff').mail
      expect(jobs.map((j) => j.voices[0].status)).toEqual(Array(5).fill('cancelled'))
    })
  })
})
