/**
 * Das Kontextmenü des Ribbons im Register (`commands.ts`, app-rahmen/77): Aktionen für den
 * Bereich unter dem Zeiger, je ausgeblendetem Bereich ein Eintrag und das Zurücksetzen.
 */
import type { Group } from './command-types'

/** Wo der Bereich unter den sichtbaren steht. */
interface RibbonAreaState {
  first: boolean
  last: boolean
}

export const ribbonAreaCommands = {
  'ribbon-hide': { title: (m) => m.sidebar.ribbon.menu.hide },
  'ribbon-up': { title: (m) => m.sidebar.ribbon.menu.up, enabled: (s) => !s.first },
  'ribbon-down': { title: (m) => m.sidebar.ribbon.menu.down, enabled: (s) => !s.last }
} as const satisfies Group<string, RibbonAreaState>

/** Ein ausgeblendeter Bereich; der Zustand ist sein Name. */
export const ribbonShowCommands = {
  'ribbon-show': { title: (m, name) => m.sidebar.ribbon.menu.show(name) }
} as const satisfies Group<string, string>

export const ribbonResetCommands = {
  'ribbon-reset': { title: (m) => m.sidebar.ribbon.menu.reset }
} as const satisfies Group<string, void>

export type RibbonMenuCommandId =
  | keyof typeof ribbonAreaCommands
  | keyof typeof ribbonShowCommands
  | keyof typeof ribbonResetCommands
