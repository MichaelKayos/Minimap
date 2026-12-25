// Weitere Konten von Claude Code für die Journeys (Job 03 Use Case 13, Job 16 Use Cases 15 bis 17): ihre Ordner neben
// Nordlicht. Die Ersatz-CLI (tests/fakes/claude-login.ts) liest dort, ob das Konto angemeldet ist.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { inPage } from './harness.mjs'
import { project } from './shared.mjs'

/** Der Konfigurationsordner des Kontos `name`; er fehlt vor dem Fall. */
export const accountFolderOf = (name) => join(dirname(project), `claude-e2e-${name}`)
export const dropFolder = (folder) => rm(folder, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })

/** Legt den Ordner an, auf Wunsch abgemeldet. */
export async function accountFolderReady(folder, { signedOut = false } = {}) {
  await mkdir(folder, { recursive: true })
  if (signedOut) await writeFile(join(folder, 'e2e-abgemeldet'), '')
}
/** Trägt das Konto über die App ein wie „Konto hinzufügen …“. */
export const addAccount = (name, folder) =>
  inPage((input) => window.minimap.accounts.add({ provider: 'claude', ...input, create: true }), { name, folder })
