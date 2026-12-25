// Ausgangslage für Job 18 „Vom Handy aus weiterarbeiten“ (job.md): Nordlicht mit Chats, die ein Ersatz beantwortet
// (`MINIMAP_E2E_KONTEN=1`, tests/e2e/build/account-chat.ts), und das Bedienfeld „Remote Control“ am Rechner. Server,
// Zertifikat, Kopplung und Handyseite sind echt (tests/e2e/build/remote-host.ts).
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, restartApp, test } from '../../support/harness.mjs'
import { openPhone } from '../../support/phone.mjs'

const profile = join(e2eRoot, 'profile')
/** Zertifikat und Kopplungen der Test-App; die des Nutzers liegen in seinem Heimverzeichnis. */
export const pairings = join(e2eRoot, 'remote-control')

/** Hängt das Aufräumen des Jobs an den umgebenden `describe`: keine Freigabe, keine Kopplung und kein neuer Chat bleiben. */
export function useStartState() {
  test.afterEach(async () => {
    await restartApp({
      whileClosed: async () => {
        for (const name of ['konten-native-sessions.json', 'konten-layouts.json', 'session-accounts.json'])
          await rm(join(profile, name), { force: true })
        await rm(pairings, { recursive: true, force: true })
      }
    })
  })
}

export const environment = { env: { MINIMAP_E2E_KONTEN: '1' } }

/** Das Bedienfeld am Rechner. */
export const panel = () => byRole('region', 'Remote Control')
export const togglePanel = () => byRole('button', 'Remote Control').click()

/** Schaltet die Freigabe ein und liest Adresse und Code, wie der Nutzer sie im Bedienfeld sieht. */
export async function shareComputer() {
  await togglePanel()
  await byRole('button', 'Remote Control aktivieren', panel()).click()
  const address = panel().getByText(/^https:\/\/[\d.]+:\d+$/)
  await expect(address).toBeVisible()
  const code = panel().getByText(/^\d{3} \d{3}$/)
  await expect(code).toBeVisible()
  return { url: await address.innerText(), code: await code.innerText() }
}

/**
 * Öffnet die Adresse auf dem Handy und koppelt es mit dem Code.
 * @param {{ url: string, code: string }} share
 */
export async function pairPhone({ url, code }) {
  const phone = await openPhone(url)
  await phone.page.getByLabel('Zugangscode').fill(code)
  return phone
}

/** Erlaubt dem einen gekoppelten Gerät am Rechner, Sessions zu starten. */
export const allowStarts = () => byRole('checkbox', 'Sessions starten erlauben', panel()).click()
