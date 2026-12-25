/**
 * Der Zusammenbau, Konten je Projekt (mehrere-konten/18): Auch ein Start über die Routen fragt, ob das Konto im
 * Projekt gilt. Die Routen nehmen `cli` aus der Phase der Anbieter; ohne die Frage dort startete es trotzdem.
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { compose } from '@src/main/app/compose'
import { APP_FILES } from '@src/main/ports/app-data'
import { fakeShell, parts, run, settle, useComposeFolder } from './compose-fakes'

useComposeFolder()

const start = { requestId: 1, request: { folder: '', name: '', prompt: '', remember: false, account: 'claude' } }

it.each([
  { chosen: ['claude:anderes'], off: true },
  { chosen: ['claude'], off: false }
])('ein Start mit der Auswahl $chosen im Projekt: Konto aus = $off', async ({ chosen, off }) => {
  writeFileSync(join(run.folder, APP_FILES.providerSettings), JSON.stringify({ [`accounts:${run.folder}`]: chosen }))
  // Der Ordner ist ein echter Pfad dieses Systems.
  const given = parts(process.platform === 'win32' ? 'win32' : 'linux')
  given.files.kind = async () => 'folder'
  const { shell, invoke } = fakeShell()
  const composed = compose(given, shell)
  await settle()
  const result = await invoke('new-session.start', { id: 1, pageId: 1 }, start)
  const kind = (result as { failure?: { kind: string } }).failure?.kind
  if (off) expect(kind).toBe('account-off')
  else expect(kind).not.toBe('account-off')
  composed.dispose()
})
