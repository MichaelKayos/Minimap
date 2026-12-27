import { describe, expect, it } from 'vitest'
import { versionOf } from '@src/main/work-contexts/link-files'
import type { CheckoutFacts } from '@src/shared/work-contexts/binding'

/** Eine Arbeitskopie, deren Ticket der Test vorgibt. */
const filesWith = (text: string | undefined) => ({
  kind: async () => 'file' as const,
  readTextInside: async () => text,
  readTextLimited: async () => undefined
})
const root: Exclude<CheckoutFacts, { kind: 'unreadable' }> = {
  kind: 'folder',
  path: 'C:/projekt',
  folder: 'ordner',
  anchor: 'ordner',
  anchorPath: 'C:/projekt'
}
const ticket = '.scratch/bereich/issues/01-ticket.md'

describe('Fassung einer verknüpften Datei (Ticket 57)', () => {
  it('nur andere Zeilenenden gelten als dieselbe Fassung (git mit core.autocrlf unter Windows)', async () => {
    const lf = await versionOf(root, 'ticket', ticket, filesWith('# Ticket\n\nText\n'))
    const crlf = await versionOf(root, 'ticket', ticket, filesWith('# Ticket\r\n\r\nText\r\n'))
    expect(crlf).toBe(lf)
  })

  it('ein geänderter Text bleibt eine andere Fassung, eine fehlende Datei hat keine', async () => {
    const before = await versionOf(root, 'ticket', ticket, filesWith('# Ticket\n'))
    expect(await versionOf(root, 'ticket', ticket, filesWith('# Ticket\n\nGeändert\n'))).not.toBe(before)
    expect(await versionOf(root, 'ticket', ticket, filesWith(undefined))).toBeUndefined()
  })
})
