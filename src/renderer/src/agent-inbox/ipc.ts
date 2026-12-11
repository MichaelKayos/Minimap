import { safeParse, type GenericSchema } from 'valibot'

export const inboxWriteRefusals = {
  invalid: { reason: 'invalid-fields' },
  failed: { reason: 'failed' }
} as const

/**
 * Die Schemas lesen Objekte und Arrays neu. So nimmt die Electron-Bridge keine
 * verschachtelten Vue-Proxys entgegen. Auch eine synchrone Ablehnung wird zum Ergebnis.
 */
export async function inboxRequest<Input, Output, const Invalid, const Failed>(
  schema: GenericSchema<unknown, Input>,
  input: unknown,
  send: (value: Input) => Promise<Output>,
  refusals: { invalid: Invalid; failed: Failed }
): Promise<Output | Invalid | Failed> {
  try {
    const snapshot = safeParse(schema, input)
    if (!snapshot.success) return refusals.invalid
    return await send(snapshot.output)
  } catch {
    return refusals.failed
  }
}
