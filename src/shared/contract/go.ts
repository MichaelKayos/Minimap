/** Vertrag für das Menü „Gehe zu“. */
import type { MenuCommand } from '../menu-keys'
import { event, type } from './define'

export type GoCommand = Extract<MenuCommand, 'backToGrid' | 'features' | 'explorer' | 'sessions' | 'nextNeedsYou' | 'splitRight' | 'splitDown'>

export const go = {
  /** Ein Eintrag unter „Gehe zu“ wurde gewählt, auch mit dem Kürzel. */
  requested: event('go.requested', type<GoCommand>())
}
