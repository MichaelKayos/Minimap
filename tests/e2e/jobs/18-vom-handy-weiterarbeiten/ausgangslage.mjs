// Ausgangslage für Job 18 „Vom Handy aus weiterarbeiten“ (job.md): Nordlicht mit Chats, die ein Ersatz beantwortet
// (`MINIMAP_E2E_KONTEN=1`, tests/e2e/build/account-chat.ts), und das Bedienfeld „Remote Control“ am Rechner. Server,
// Zertifikat, Kopplung und Handyseite sind echt (tests/e2e/build/remote-host.ts).
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, restartApp, test } from '../../support/harness.mjs'
import { openPhone } from '../../support/phone.mjs'

const profile = join(e2eRoot, 'profile')
/** Zertifikat und Kopplungen der Test-App; die des Nutzers liegen in seinem Heimverzeichnis. */
export const pairings = join(e2eRoot, 'remote-control')

/** Der Haken „Beim Start von Minimap aktivieren“ gälte sonst auch für die folgenden Fälle. */
async function forgetAutoStart() {
  const file = join(profile, 'settings.json')
  const { remoteControlAutoStart: _, ...others } = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'))
  await writeFile(file, JSON.stringify(others))
}

/** Hängt das Aufräumen des Jobs an den umgebenden `describe`: keine Freigabe, keine Kopplung und kein neuer Chat bleiben. */
export function useStartState() {
  test.afterEach(async () => {
    await restartApp({
      whileClosed: async () => {
        for (const name of ['konten-native-sessions.json', 'konten-layouts.json', 'session-accounts.json'])
          await rm(join(profile, name), { force: true })
        await rm(pairings, { recursive: true, force: true })
        await forgetAutoStart()
      }
    })
  })
}

export const environment = { env: { MINIMAP_E2E_KONTEN: '1' } }

/** Das Bedienfeld am Rechner. */
export const panel = () => byRole('region', 'Remote Control')
export const togglePanel = () => byRole('button', 'Remote Control').click()
/** Die Adresse steht nur da, solange die Freigabe läuft. */
export const sharedAddress = () => panel().getByText(/^https:\/\/[\d.]+:\d+$/)
export const accessCode = () => panel().getByText(/^\d{3} \d{3}$/)

/** Schaltet die Freigabe ein und liest Adresse und Code, wie der Nutzer sie im Bedienfeld sieht. */
export async function shareComputer() {
  await togglePanel()
  await byRole('button', 'Remote Control aktivieren', panel()).click()
  const address = sharedAddress()
  await expect(address).toBeVisible()
  const code = accessCode()
  await expect(code).toBeVisible()
  return { url: await address.innerText(), code: await code.innerText() }
}

/**
 * Öffnet die Adresse auf dem Handy und koppelt es mit dem Code; die Seite beginnt bei den Chats.
 * @param {{ url: string, code: string }} share
 */
export async function pairPhone({ url, code }) {
  const phone = await openPhone(url)
  await phone.page.getByLabel('Zugangscode').fill(code)
  await expect(byRole('heading', 'Chats', phone.page)).toBeVisible()
  return phone
}

/** Erlaubt dem einen gekoppelten Gerät am Rechner, Sessions zu starten. */
export const allowStarts = () => byRole('checkbox', 'Sessions starten erlauben', panel()).click()
