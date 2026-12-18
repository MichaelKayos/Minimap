/**
 * Die Gruppen der Seite „Einstellungen“ (app-rahmen/75, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidungen 15, 25 und 26). Reine Logik
 * ohne Vue: welche Gruppen es gibt und in welcher Reihenfolge, wie ihr Abschnitt heißt,
 * welche als sichtbar gilt und wie die Gliederung in der Seitenleiste aussieht. Seite
 * (`SettingsPage.vue`) und Gliederung (`SettingsOutline.vue`) lesen beide nur hier.
 */
import type { SideListRow } from '../frame/sidebar-lists'

/**
 * Die Gruppen in ihrer Reihenfolge. Allgemein und Dokumente gelten für alle Ordner, Dieser
 * Ordner für den geöffneten (Entscheidung 25). Anbieter (app-rahmen/76) trennt in sich „Für
 * alle Ordner“ und „Für diesen Ordner“ wie früher der Dialog. Die Liste der Erweiterungen
 * steht am Ende (erweiterungen/07, Abnahme 06).
 */
export const SETTINGS_GROUPS = ['general', 'documents', 'providers', 'folder', 'extensions'] as const
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number]

/** Die feste ID des Abschnitts einer Gruppe; sein `h2` heißt `…-heading`. */
export const settingsGroupId = (group: SettingsGroup): string => `settings-${group}`

/** Wo der Abschnitt einer Gruppe beginnt, in Pixeln vom oberen Rand des Scrollbereichs. */
export interface GroupTop {
  group: SettingsGroup
  top: number
}

/**
 * Die Gruppe, die als sichtbar gilt (Entscheidung 26): die letzte, deren Abschnitt über
 * `line` beginnt, sonst die erste. Ist die Seite ganz nach unten gerollt (`atEnd`), die
 * letzte: Sie kann nicht weiter nach oben kommen. `pin` ist der letzte Sprung und wo er
 * seinen Abschnitt hinrollte: Steht der Abschnitt noch dort, bleibt seine Gruppe sichtbar,
 * auch wenn die Seite sie nicht bis zur Linie rollen konnte (app-rahmen/76).
 */
export function visibleGroup(
  tops: readonly GroupTop[],
  line: number,
  atEnd: boolean,
  pin?: GroupTop
): SettingsGroup | undefined {
  const pinned = pin && tops.find(({ group }) => group === pin.group)
  if (pinned && Math.abs(pinned.top - pin.top) <= 1) return pin.group
  if (atEnd) return tops.at(-1)?.group
  return tops.filter(({ top }) => top <= line).at(-1)?.group ?? tops[0]?.group
}

/** Die Gliederung: je Gruppe eine Zeile, die sichtbare mit `current` (`aria-current="location"`). */
export function outlineRows(names: Readonly<Record<SettingsGroup, string>>, visible: SettingsGroup): SideListRow[] {
  return SETTINGS_GROUPS.map((group) => ({ key: group, title: names[group], current: group === visible }))
}

export const isSettingsGroup = (value: string): value is SettingsGroup =>
  (SETTINGS_GROUPS as readonly string[]).includes(value)
