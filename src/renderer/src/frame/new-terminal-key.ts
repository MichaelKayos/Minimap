import { appMenuCommands } from '../../../shared/app-menu-commands'
import { matchesKeys, type KeyPress } from '../../../shared/command-keys'
import type { HostInfo } from '../../../shared/host'

type Press = KeyPress & Pick<KeyboardEvent, 'type' | 'repeat'>

export function opensNewTerminal(press: Press, host: HostInfo['id']): boolean {
  return press.type === 'keydown' && !press.repeat && matchesKeys(press, appMenuCommands['new-terminal'].keys, host)
}
