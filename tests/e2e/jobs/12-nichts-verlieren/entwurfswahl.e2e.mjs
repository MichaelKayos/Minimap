/** Die Wahl des gespeicherten Chatentwurfs erhält seine Warteschlange bis über den Neustart. */
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../../support/driver.mjs'
import { byRole, e2eRoot, expect, inPage, page, restartApp, test } from '../../support/harness.mjs'
import { nativeChats, removeNativeChats } from '../../support/native-chats.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { openProjectWindow, showSessions } from '../../support/session-tree.mjs'

const profile = join(e2eRoot, 'profile')
const env = { MINIMAP_E2E_MAIL: '1' }
const approving = { ...env, MINIMAP_E2E_APPROVAL: '1' }
const title = 'Entwurfswahl'
const original = { revision: 'entwurf-a', text: 'A', quote: '', references: [], items: [] }
const item = {
  id: 'folgeauftrag',
  text: 'Danach prüfen',
  quote: '',
  references: [],
  options: { model: 'm', profile: 'read-only', effort: null }
}
const stored = { ...original, revision: 'entwurf-c', text: 'C', items: [item] }
const expected = { draft: { text: stored.text, items: stored.items }, history: [] }
const composer = () => byRole('textbox', 'Nachricht')
const queue = () => byRole('region', 'Warteschlange')
const queuedItem = () => queue().getByText(item.text, { exact: true })
const pausedQueueStatus = () =>
  queue()
    .getByRole('status')
    .filter({ hasText: /^Pausiert$/ })
const chooseStored = () => byRole('button', 'Gespeicherten Entwurf')

/** Liest die Fassung der Testsession aus dem Journal des Ersatzkontos. */
async function onDisk(sessionId) {
  const entries = await nativeChats('mail-')
  const entry = entries.find((row) => row.conversation.snapshot.sessionId === sessionId)
  return { draft: entry?.draft, history: entry?.conversation.history }
}

async function openChat() {
  await showSessions()
  await byRole('treeitem', new RegExp('^' + title + '\\b')).click()
}

nordlicht(() => {
  test.describe('Nichts verlieren › Gespeicherten Chatentwurf übernehmen', () => {
    test.afterEach(async () => {
      await restartApp({
        whileClosed: async () => {
          await removeNativeChats('mail-')
          await rm(join(profile, 'mail-layouts.json'), { force: true })
          await rm(join(profile, 'mail-native-owner-options.json'), { force: true })
          await rm(join(profile, 'mail-native-command-receipts.json'), { force: true })
        }
      })
    })

    // Ersatzkonto für Codex mit MINIMAP_E2E_MAIL=1 (tests/e2e/build/mail-provider.ts).
    // 1. Nordlicht und den Chat des Ersatzkontos öffnen → Editor und Journal zeigen A.
    // 2. C mit einem wartenden Auftrag sichern, während A im Editor steht → C liegt auf der Platte, A bleibt offen.
    // 3. B eingeben, „Gespeicherten Entwurf“ wählen → C steht im Editor, die Warteschlange zeigt den Auftrag und „Pausiert“.
    // 4. Minimap regulär beenden → C und der Auftrag stehen nach dem Sichern auf der Platte.
    // 5. Minimap neu starten und den Chat öffnen → C und der pausierte Auftrag sind wieder da, der Verlauf bleibt leer.
    test('Gespeicherter Entwurf und pausierter Auftrag bleiben über den Neustart erhalten', async () => {
      const sessionId = await test.step('Nordlicht und den Chat mit Entwurf A öffnen', async () => {
        await restartApp({ env })
        await openProjectWindow()
        const account = await inPage(() => window.minimap.native.connection('codex'))
        expect(account).toMatchObject({ state: 'ready', accountId: 'local', subscription: true })

        const opened = await inPage(() => window.minimap.native.open('codex'))
        const id = opened.value?.snapshot.sessionId
        expect(typeof id).toBe('string')
        expect(opened.value?.snapshot).toMatchObject({
          providerId: 'codex',
          accountId: 'local',
          threadId: 'thread-' + id
        })
        const named = await inPage(({ id, title }) => window.minimap.native.rename({ sessionId: id, name: title }), {
          id,
          title
        })
        expect(named).toEqual({ value: true })
        const saved = await inPage(
          ({ id, draft }) => window.minimap.native.saveDraft({ sessionId: id, previous: null, draft }),
          { id, draft: original }
        )
        expect(saved).toEqual({ value: true })
        expect(await onDisk(id)).toMatchObject({ draft: original, history: [] })
        await openChat()
        await expect(composer()).toHaveValue(original.text)
        return id
      })

      await test.step('C mit einem wartenden Auftrag sichern, während A im Editor steht', async () => {
        const saved = await inPage((input) => window.minimap.native.saveDraft(input), {
          sessionId,
          previous: original.revision,
          draft: stored
        })
        expect(saved).toEqual({ value: true })
        expect(await onDisk(sessionId)).toMatchObject({ draft: stored, history: [] })
        await expect(composer()).toHaveValue(original.text)
      })

      await test.step('B eingeben und „Gespeicherten Entwurf“ wählen', async () => {
        await composer().fill('B')
        await expect(chooseStored()).toBeVisible()
        await expect(composer()).toHaveValue('B')
        await chooseStored().click()
        await expect(composer()).toHaveValue(stored.text)
        // Auch bei einem Anzeigefehler soll die Journey danach das Journal beim Beenden prüfen.
        await expect.soft(queuedItem(), 'Wartender Auftrag im offenen Chat').toBeVisible()
        await expect.soft(pausedQueueStatus(), 'Pausierte Warteschlange im offenen Chat').toBeVisible()
      })

      await test.step('Minimap beenden: Der gespeicherte Entwurf behält den Auftrag', async () => {
        const previousWindow = page()
        // Reguläres Beenden wartet über den Entwurfswächter auf eine ausstehende Sicherung.
        await host.quit()
        await restartApp({
          env,
          afterExit: 'clean',
          whileClosed: async () => {
            expect
              .soft(await onDisk(sessionId), 'Entwurf nach dem Beenden und vor dem Neustart')
              .toMatchObject(expected)
          }
        })
        expect(previousWindow.isClosed()).toBe(true)
      })

      await test.step('Nach dem Neustart den Chat mit pausiertem Auftrag und leerem Verlauf öffnen', async () => {
        await openProjectWindow()
        expect.soft(await onDisk(sessionId), 'Entwurf auf der Platte nach dem Neustart').toMatchObject(expected)
        const snapshot = await inPage((id) => window.minimap.native.snapshot(id), sessionId)
        expect.soft(snapshot, 'Momentaufnahme nach dem Neustart').toMatchObject({
          value: { ...expected, snapshot: { sessionId } }
        })

        await openChat()
        await expect(composer()).toHaveValue(stored.text)
        await expect(queuedItem()).toBeVisible()
        await expect(pausedQueueStatus()).toBeVisible()
        await expect(
          byRole('heading', 'Was soll der Agent in diesem Ordner tun?', byRole('region', 'Gespräch'))
        ).toBeVisible()
      })
    })

    // Ersatzkonto wie oben, mit Freigaben (remote-control/545).
    // 1. Den Chat mit gesichertem Text und „Mit Dateifreigabe“ öffnen → der Knopf nennt „Mit Dateifreigabe“.
    // 2. „Nur lesen“ wählen → der Knopf nennt es.
    // 3. Minimap regulär beenden → „Nur lesen“ steht beim unveränderten Text auf der Platte.
    // 4. Neu starten und den Chat öffnen → Text und „Nur lesen“ stehen wieder da.
    // 5. Absenden → der Auftrag geht mit „Nur lesen“ hinaus.
    test('„Nur lesen“ nach gesichertem Text gilt nach dem Neustart weiter', async () => {
      const access = (name) => byRole('button', 'Berechtigungen · ' + name)
      const options = { model: 'm', effort: 'low', profile: 'approval' }
      const sessionId = await test.step('Den Chat mit „Mit Dateifreigabe“ öffnen', async () => {
        await restartApp({ env: approving })
        await openProjectWindow()
        const opened = await inPage(() => window.minimap.native.open('codex'))
        const id = opened.value?.snapshot.sessionId
        await inPage(({ id, title }) => window.minimap.native.rename({ sessionId: id, name: title }), { id, title })
        const draft = { ...original, options }
        const saved = await inPage((input) => window.minimap.native.saveDraft(input), {
          sessionId: id,
          previous: null,
          draft
        })
        expect(saved).toEqual({ value: true })
        await openChat()
        await expect(access('Mit Dateifreigabe')).toBeVisible()
        return id
      })

      await test.step('„Nur lesen“ wählen', async () => {
        await access('Mit Dateifreigabe').click()
        await byRole('menuitemradio', /^Nur lesen/).click()
        await expect(access('Nur lesen')).toBeVisible()
      })

      const kept = { draft: { text: original.text, options: { ...options, profile: 'read-only' } }, history: [] }
      await test.step('Minimap beenden: „Nur lesen“ steht auf der Platte', async () => {
        await host.quit()
        await restartApp({
          env: approving,
          afterExit: 'clean',
          whileClosed: async () => expect(await onDisk(sessionId)).toMatchObject(kept)
        })
      })

      await test.step('Nach dem Neustart stehen Text und „Nur lesen“ wieder da', async () => {
        await openProjectWindow()
        await openChat()
        await expect(composer()).toHaveValue(original.text)
        await expect(access('Nur lesen')).toBeVisible()
      })

      await test.step('Absenden: Der Auftrag geht mit „Nur lesen“ hinaus', async () => {
        await composer().press('Enter')
        const started = async () =>
          (await onDisk(sessionId)).history?.[0]?.events.find(({ kind }) => kind === 'started')?.config.profile
        await expect.poll(started).toBe('read-only')
      })
    })
  })
})
