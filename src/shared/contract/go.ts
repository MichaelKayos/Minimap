/** Vertrag für das Menü „Gehe zu“. */
import type { MenuCommand } from '../menu-keys'
import * as v from 'valibot'
import { event, schemaOf } from './define'

export type GoCommand = Extract<
  MenuCommand,
  | 'backToGrid'
  | 'features'
  | 'explorer'
  | 'sessions'
  | 'nextNeedsYou'
  | 'splitRight'
  | 'splitDown'
  | 'maximize'
  | 'closePane'
  | 'paneLeft'
  | 'paneRight'
  | 'paneUp'
  | 'paneDown'
>

const goCommands = [
  'backToGrid',
  'features',
  'explorer',
  'sessions',
  'nextNeedsYou',
  'splitRight',
  'splitDown',
  'maximize',
  'closePane',
  'paneLeft',
  'paneRight',
  'paneUp',
  'paneDown'
] as const satisfies readonly GoCommand[]

export const go = {
  /** Ein Eintrag unter „Gehe zu“ wurde gewählt, auch mit dem Kürzel. */
  requested: event('go.requested', schemaOf<GoCommand>()(v.picklist(goCommands)))
}
