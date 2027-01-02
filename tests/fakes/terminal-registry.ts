/* Der Test ersetzt den Zusammenbau, nicht die Besitzprüfung. */
import { testSessionRegister } from './session-service'
import { createTerminals } from '@src/main/terminal/terminals'
import { createSessionOwnership } from '@src/main/providers'

export function testPreparation() {
  return testSessionRegister(
    { read: () => ({ ok: true, value: undefined }), update: () => ({ ok: true }) },
    { error: () => {} }
  ).commands.prepareTerminal
}
type Parts = Parameters<typeof createTerminals>[0]
export function testTerminals({
  ownership = createSessionOwnership(),
  prepareSession = testPreparation(),
  ...parts
}: Omit<Parts, 'ownership' | 'prepareSession'> & Partial<Pick<Parts, 'ownership' | 'prepareSession'>>) {
  return createTerminals({ ...parts, ownership, prepareSession })
}
