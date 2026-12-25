/** Die Argumente eines Turns von Claude nativ, wie der Startdienst sie zusammensetzt; leer, wenn er ablehnt. */
import { printCall } from '@src/main/adapters/claude-native/request'
import { composeCall } from '@src/shared/cli-calls/compose'

export function printArgs(...given: Parameters<typeof printCall>): string[] {
  const { path, request } = printCall(...given)
  const plan = composeCall(path, {}, request)
  return 'reason' in plan ? [] : [...plan.args]
}
