/** Vertrag für das Menü „Gehe zu“. */
import type { MenuCommand } from '../menu-keys'
import * as v from 'valibot'
import { event, schemaOf } from './define'

export type GoCommand = Extract<MenuCommand, 'backToGrid' | 'features' | 'explorer' | 'sessions' | 'nextNeedsYou' | 'splitRight' | 'splitDown' | 'maximize'>

const goCommands = ['backToGrid', 'features', 'explorer', 'sessions', 'nextNeedsYou', 'splitRight', 'splitDown', 'maximize'] as const satisfies readonly GoCommand[]

export const go = {
  /** Ein Eintrag unter „Gehe zu“ wurde gewählt, auch mit dem Kürzel. */
  requested: event('go.requested', schemaOf<GoCommand>()(v.picklist(goCommands)))
}
