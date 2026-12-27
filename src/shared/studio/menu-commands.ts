/**
 * Die Menüs des Reiters „Studio“ (design-studio/08): das Menü ⋯ eines Prototyps und das Plus über der Liste (Q8,
 * Q17). Sie gehören dem Design-Studio (erweiterungen/36) und stehen nicht im Register des Kerns (`commands.ts`); nur
 * die Listen des Studios lesen sie.
 */
import type { Group } from '../command-types'

/** Was das Menü eines Prototyps weiß. */
interface StudioMenuState {
  /** Fassung 1, gültig: Ändern und Löschen gehen. Eine neuere Fassung ist nur lesbar. */
  editable: boolean
  /** Eine Session ist zugeordnet: „Session wechseln …“ statt „Session zuordnen …“. */
  hasSession: boolean
  /**
   * Die Entscheidungen laufen und der Prototyp hat eine Datei als Quelle (agent-driven-interactions/20): „Zur
   * Entscheidung stellen …“ steht im Menü; mit Session ist es wählbar. Fehlt: kein Eintrag.
   */
  offer?: boolean | undefined
}

export const studioMenuCommands = {
  'studio-open': { title: (m) => m.studio.menu.open },
  'studio-assign': {
    title: (m, s) => (s.hasSession ? m.studio.menu.change : m.studio.menu.assign),
    enabled: (s) => s.editable,
    reason: (m, s) => (s.editable ? undefined : m.studio.newer)
  },
  'studio-new-session': {
    title: (m) => m.studio.menu.newSession,
    enabled: (s) => s.editable,
    reason: (m, s) => (s.editable ? undefined : m.studio.newer)
  },
  // D6a, D11: auch eine Dev-URL bekommt ihr Designsystem hier, im Dialog „Designsystem wählen“.
  'studio-choose-design-system': {
    title: (m) => m.studio.menu.chooseDesignSystem,
    enabled: (s) => s.editable,
    reason: (m, s) => (s.editable ? undefined : m.studio.newer)
  },
  'studio-offer': {
    title: (m) => m.studio.menu.offer,
    visible: (s) => !!s.offer,
    enabled: (s) => s.editable && s.hasSession
  },
  'studio-remove': {
    title: (m) => m.studio.menu.remove,
    enabled: (s) => s.editable,
    reason: (m, s) => (s.editable ? undefined : m.studio.newer),
    section: 'remove',
    danger: true
  }
} as const satisfies Group<string, StudioMenuState>

/** Das Plus über der Liste. */
export const studioAddCommands = {
  'studio-add-dev-url': { title: (m) => m.studio.menu.addDevUrl },
  'studio-create': { title: (m) => m.studio.menu.create }
} as const satisfies Group<string, void>

/** Was das Menü eines Designsystems weiß (design-systems/05, D14, D15). */
interface DesignSystemMenuState {
  /** Das Designsystem ist der Standard: kein zweites Mal setzen, nicht löschen. */
  isDefault: boolean
  /** Es hat seine Datei unter `prototypes/` (D9) und lässt sich öffnen. */
  canOpen: boolean
}

/** Das Menü ⋯ eines Designsystems im Abschnitt „Designsysteme“. */
export const designSystemMenuCommands = {
  'design-system-open': { title: (m) => m.studio.designSystems.menu.open, enabled: (s) => s.canOpen },
  'design-system-default': {
    title: (m) => m.studio.designSystems.menu.makeDefault,
    enabled: (s) => !s.isDefault
  },
  'design-system-duplicate': { title: (m) => m.studio.designSystems.menu.duplicate },
  'design-system-delete': {
    title: (m) => m.studio.designSystems.menu.remove,
    enabled: (s) => !s.isDefault,
    reason: (m, s) => (s.isDefault ? m.studio.designSystems.menu.defaultLocked : undefined),
    section: 'remove',
    danger: true
  }
} as const satisfies Group<string, DesignSystemMenuState>

/** Das Plus im Abschnitt „Designsysteme“; Duplizieren erst, wenn es eines gibt. */
export const designSystemAddCommands = {
  'design-system-describe': { title: (m) => m.studio.designSystems.create.describe },
  'design-system-derive': { title: (m) => m.studio.designSystems.create.derive },
  'design-system-import': { title: (m) => m.studio.designSystems.create.import },
  'design-system-duplicate-default': {
    title: (m) => m.studio.designSystems.create.duplicate,
    enabled: (s) => s.hasSystems,
    section: 'copy'
  }
} as const satisfies Group<string, { hasSystems: boolean }>
