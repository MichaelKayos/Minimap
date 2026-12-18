/**
 * Was der Knopf der Seitenleiste, das Ribbon und „Seitenleiste zeigen“ mit Spalte und
 * Schublade tun (app-rahmen/28, 31, 51, 68; aus `use-sidebar-drawer.ts` gezogen,
 * infrastructure/27): im schmalen Fenster die Schublade, im breiten die Spalte. Reine Funktionen;
 * Lebenszyklus, `matchMedia` und Beobachter bleiben im Composable.
 */
import { drawerWidth, RIBBON_OPEN_WIDTH, RIBBON_WIDTH } from './sidebar-width'

/** Wie Spalte und Schublade gerade stehen. */
interface SidebarState {
  /** Das Fenster ist schmal (bis 760 px): Die Seitenleiste ist eine Schublade. */
  narrow: boolean
  /** Die Spalte ist im breiten Fenster eingeklappt. */
  collapsed: boolean
  /** Die Schublade ist offen. */
  visible: boolean
}

/** Was ein Knopf an Spalte oder Schublade auslöst. */
type SidebarAction = 'focus-panel' | 'collapse' | 'expand' | 'close' | 'open'

/**
 * Der Knopf in der Titelzeile und „Ansicht → Seitenleiste“: Kam er aus dem Fokusmodus
 * eines Dokuments (`exited`) und steht die Spalte, geht der Fokus nur in den Baum.
 */
export function sidebarToggleAction({ narrow, collapsed, visible }: SidebarState, exited: boolean): SidebarAction {
  if (exited && !narrow && !collapsed) return 'focus-panel'
  if (!narrow) return collapsed ? 'expand' : 'collapse'
  return visible ? 'close' : 'open'
}

/** Klick im Ribbon auf den gewählten Bereich (Entscheidung 4): wie der Knopf, nur ohne den Fokus in den Baum. */
export function ribbonToggleAction({
  narrow,
  collapsed,
  visible
}: SidebarState): Exclude<SidebarAction, 'focus-panel'> {
  if (!narrow) return collapsed ? 'expand' : 'collapse'
  return visible ? 'close' : 'open'
}

/**
 * Die Seitenleiste zeigen: im schmalen Fenster die Schublade öffnen, wenn sie zu ist oder
 * ein Auslöser sie öffnet (`fromOpener`, etwa das Ribbon, das dann ihr Ziel für den Fokus
 * wird); sonst die Spalte ausklappen, wenn sie nicht zu sehen ist (`closed`). Steht schon
 * alles, nichts.
 */
export function revealAction(
  { narrow, visible }: Pick<SidebarState, 'narrow' | 'visible'>,
  fromOpener: boolean,
  closed: boolean
): 'open' | 'expand' | undefined {
  if (narrow && (fromOpener || !visible)) return 'open'
  return closed ? 'expand' : undefined
}

/** Die Breiten von Seitenleiste, Schublade (höchstens bis 24 px vor den Rand) und Ribbon als CSS-Variablen. */
export function sidebarStyleVars(sizes: {
  shown: number
  rightShown: number
  width: number
  windowWidth: number
}): Record<string, string> {
  return {
    '--ribbon-width': `${RIBBON_WIDTH}px`,
    '--ribbon-open-width': `${RIBBON_OPEN_WIDTH}px`,
    '--sidebar-width': `${sizes.shown}px`,
    '--right-sidebar-width': `${sizes.rightShown}px`,
    '--drawer-width': `${drawerWidth(sizes.width, sizes.windowWidth)}px`
  }
}
