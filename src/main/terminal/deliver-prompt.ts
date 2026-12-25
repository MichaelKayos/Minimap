import { setTimeout as delay } from 'node:timers/promises'
import type { TerminalScreen } from '../../shared/terminal'
import type { PromptReader } from '../../shared/rename/prompt-screen'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import { bracketedPaste } from '../../shared/prompts/encode/terminal'

interface Connection {
  screen(): Promise<TerminalScreen | undefined>
  write(data: string): boolean
}
interface Access {
  /** Wie der Anbieter der Session seine Eingabe zeigt (`promptReaderOf`). */
  input: PromptReader
  current(): boolean
  stillAllowed(): Promise<boolean>
  verifyTarget?(): Promise<boolean>
  connection(): Connection | undefined
  listed(): Promise<ListedNow | undefined>
  pause?: (ms: number) => Promise<void>
}

/** Das Anhängen kann nach dem Öffnen noch laufen. Nur die Anzeige wird erneut geprüft, nie die Eingabe gesendet. */
async function allowed(access: Access) {
  return access.current() && (await access.stillAllowed()) && access.current()
}

async function waitFor<T>(access: Access, read: () => Promise<T | undefined>) {
  const pause = access.pause ?? delay
  for (let i = 0; i < 30 && access.current(); i++) {
    await pause(150)
    if (!(await allowed(access))) return undefined
    const result = await read()
    if (!(await allowed(access))) return undefined
    if (result !== undefined && access.current()) return result
  }
  return undefined
}

async function ready(access: Access) {
  const { input } = access
  const connection = access.connection()
  if (!connection) return undefined
  const listed = await access.listed()
  if (!input.isFree(listed)) return undefined
  if (!(await allowed(access))) return undefined
  const before = await connection.screen()
  return before && input.showsEmptyPrompt(before, listed.name) ? { connection, name: listed.name } : undefined
}

async function write(access: Access, connection: Connection, data: string) {
  if (access.verifyTarget && !(await access.verifyTarget())) return false
  if (!(await allowed(access)) || !access.current()) return false
  return connection.write(data)
}

export async function deliverPrompt(access: Access, prompt: string) {
  const { input } = access
  const slot = await waitFor(access, () => ready(access))
  if (!slot || !access.current()) return false
  const { connection, name } = slot
  // Das Terminal verarbeitet Zeilenumbrüche nur innerhalb eines eingefügten Blocks als Text.
  if (!(await write(access, connection, bracketedPaste(prompt)))) return false
  const typed = await waitFor(access, async () => {
    const screen = await connection.screen()
    return screen && input.holdsCommand(screen, prompt, name) ? true : undefined
  })
  if (!typed || !(await write(access, connection, '\r'))) return false
  return !!(await waitFor(access, async () => {
    const screen = await connection.screen()
    return screen && input.showsEmptyInput(screen) ? true : undefined
  }))
}
