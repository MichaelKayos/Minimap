/**
 * Das Register der Erweiterungen zur Laufzeit (erweiterungen/25, Q1, Q24): Kern- und Nutzer-Erweiterungen in einer
 * Liste, aus der dieselben Ableitungen (`./registry.ts`) und derselbe Schalter (`switchedOrder`) rechnen.
 *
 * Der Kern gilt als geprüft (`checkedPlugins` beim Laden der Liste; eine Kollision im Kern ist ein Programmierfehler,
 * die Ableitungen werfen `plugin-duplicate`). Eine Nutzer-Erweiterung kommt beim Hinzufügen durch zwei Prüfungen,
 * beide als Ergebnis, nie als Wurf: ein Befund von `pluginProblem` ergibt `invalid-manifest`; eine `id` oder ein Name
 * (Vertrag, Einstellung, Befehl, Seite, Ribbon-Bereich, Inhaltsart), den schon eine eingetragene trägt, ergibt
 * `name-conflict`. Nur diese Erweiterung steht dann, die übrigen laufen; eine Ableitung sieht sie nie.
 *
 * Zwei Nutzer-Erweiterungen kollidieren nie: Ihre Namen sind `<id>.<name>`, IDs haben keinen Punkt, und der Lader
 * macht IDs eindeutig. Treffen kann nur ein Name des Kerns mit Punkt; die Regel ist eine Abwehr.
 *
 * Ohne Node und Vue: Fenster und (mit erweiterungen/19) Hauptprozess rechnen mit derselben Funktion.
 */
import { nameIn, pluginProblem, type Plugin } from './define'
import type { FailureReason } from './failure'
import { contractOf, menuCommandsOf, pagesOf, ribbonAreasOf, settingsOf, uiCommandsOf } from './registry'

interface Register {
  /** Der Kern und die eingetragenen Nutzer-Erweiterungen, in dieser Folge. */
  readonly plugins: readonly Plugin[]
  /** Die Nutzer-Erweiterungen, die nicht eingetragen sind, mit Grund. */
  readonly failed: ReadonlyMap<string, FailureReason>
}

/**
 * Die Namen einer Erweiterung im Register, je mit ihrer Art (`setting:<name>`): Befehle des App-Menüs und der
 * Oberfläche teilen einen Raum, „Gehe zu“ eines Ribbon-Bereichs (`go-<bereich>`) ist ein Befehl.
 */
export function namesOf(plugin: Plugin): ReadonlySet<string> {
  const one = [plugin]
  const areas = ribbonAreasOf(one).map(({ id }) => id)
  return new Set([
    ...Object.keys(contractOf(one)).map((name) => `contract:${name}`),
    ...Object.keys(settingsOf(one)).map((name) => `setting:${name}`),
    ...[...Object.keys(menuCommandsOf(one)), ...Object.keys(uiCommandsOf(one))].map((name) => `command:${name}`),
    ...pagesOf(one).map((name) => `page:${name}`),
    ...areas.map((name) => `ribbon-area:${name}`),
    ...areas.map((name) => `command:go-${name}`),
    ...Object.keys(plugin.paneKinds ?? {}).map((kind) => `pane-kind:${nameIn(plugin, kind)}`)
  ])
}

/** Trägt den Kern und danach jede Nutzer-Erweiterung in Folge ein; wirft nie. */
export function registerPlugins(core: readonly Plugin[], users: readonly Plugin[]): Register {
  const ids = new Set(core.map(({ id }) => id))
  const taken = new Set(core.flatMap((plugin) => [...namesOf(plugin)]))
  const plugins: Plugin[] = [...core]
  const failed = new Map<string, FailureReason>()
  for (const user of users) {
    if (pluginProblem(user) !== undefined) {
      failed.set(user.id, 'invalid-manifest')
      continue
    }
    const names = namesOf(user)
    if (ids.has(user.id) || [...names].some((name) => taken.has(name))) {
      failed.set(user.id, 'name-conflict')
      continue
    }
    ids.add(user.id)
    for (const name of names) taken.add(name)
    plugins.push(user)
  }
  return { plugins, failed }
}
