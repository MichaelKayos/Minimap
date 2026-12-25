// Das Projekt-Kit in einer Kopie von `fixtures/project-kit`, gestartet wie von einem Menschen.
import { execFile } from 'node:child_process'
import { cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { KIT_FILE } from '@src/shared/project-kit/head'
import { KIT_TEMPLATE } from '../../../scripts/project-kit/bundle.mjs'

/** Die Wörter des Kits für die Aktivierung; der Test der Inbox vergleicht sie über `@tests` mit seinem Katalog. */
export { ACTIVATION_WORDS } from '../../../scripts/project-kit/commands/agents.ts'

export const FIXTURE = resolve('fixtures/project-kit')

/** Eine Kopie des Projekts mit dem Kit unter `folder`, in einem Ordner ohne `node_modules`. */
export async function projectIn(folder: string, name: string): Promise<string> {
  const root = join(folder, name)
  await cp(FIXTURE, root, { recursive: true })
  await cp(resolve(KIT_TEMPLATE), join(root, KIT_FILE))
  return root
}

/** Startet das Kit; der Arbeitsordner ist absichtlich ein anderer. */
export function start(root: string, ...args: string[]): Promise<{ code: number; out: string; err: string }> {
  return new Promise((done) => {
    execFile(process.execPath, [join(root, KIT_FILE), ...args], { cwd: tmpdir() }, (error, out, err) =>
      done({ code: typeof error?.code === 'number' ? error.code : error ? -1 : 0, out, err })
    )
  })
}

/** Startet das Kit mit `--json` und liest die Antwort. */
export async function ask(root: string, ...args: string[]) {
  const { code, out } = await start(root, ...args, '--json')
  return { code, json: JSON.parse(out) }
}

/** Die Angaben, ohne die ein Befehl keine Antwort im Projekt der Fixtures hat. */
export const NEEDED_ARGS: Readonly<Record<string, string[]>> = {
  ticket: ['bestellung/02'],
  pr: ['12'],
  spur: ['arbeit/bestellung/specs/bestellen.md']
}
