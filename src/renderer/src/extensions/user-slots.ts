/**
 * Die Naht für Teile von Nutzer-Erweiterungen im Store `plugin-slots` (erweiterungen/25, 26): Aus dem Manifest
 * (`manifestToPlugin`) entsteht je Erweiterung ein Teil in derselben Form wie beim Kern. Er trägt Fähigkeiten
 * (`capabilities` des Manifests) und Inhaltsarten der Felder (`paneKinds`, erweiterungen/24, `./user-pane-kinds.ts`);
 * weitere Beiträge zu den Behältern folgen mit erweiterungen/28, 29 über dieselbe Naht.
 *
 * Eine Fähigkeit steht da, bevor das Bündel lädt: als Stellvertreter, der beim ersten Gebrauch lädt (`load`) und jede
 * Antwort mit den Schemas der Fähigkeit prüft (`checkedImpl`). Antwort vor dem Laden ist dieselbe allgemeine Regel wie
 * im Hauptprozess: eine Methode, die sofort antworten muss (`sync`), sagt `unavailable`, bis das Bündel da ist, und
 * rechnet dann neu (reaktiv); eine asynchrone wartet auf das Bündel; eine Komponente lädt wie eine asynchrone
 * Komponente und zeigt nichts, wenn das Bündel sie nicht hat. Nennt das Bündel die angekündigte Fähigkeit nicht oder
 * passt sie nicht zur Schnittstelle (eine Komponente fehlt), meldet der Stellvertreter es einmal (`invalid`): Der Store
 * markiert die Erweiterung als fehlgeschlagen, und der nächste Anbieter gilt. Die Reaktivität (eine Zelle, eine asynchrone
 * Komponente) gibt der Store, der den Teil baut: Ein reines Modul der Oberfläche importiert Vue nicht.
 *
 * Ribbon-Bereiche und der eigene Abschnitt (erweiterungen/29) kommen über dieselbe Naht: je Bereich aus dem Manifest
 * eine Hülle seiner Liste (`sidebarLists`, Name `<id>.<bereich>`) und sein Zähler (`ribbonCounts`, leer bis das
 * Bündel geladen ist), mit `contributes.settingsSection` die Hülle des Abschnitts (`settingsSections[id]`). Die Hüllen
 * laden das Bündel erst beim Öffnen; sie baut der Store (`UserContainers`).
 */
import { capabilities, type ImplOf, type RendererCapabilityName } from '../../../shared/capabilities'
import { checkedImpl } from '../../../shared/capabilities/checked'
import type { CapabilitySide, CapabilitySpec } from '../../../shared/capabilities/define'
import { userMayOffer } from '../../../shared/capabilities/names'
import { nameIn } from '../../../shared/plugins/define'
import type { UserPlugin } from '../../../shared/plugins/manifest-to-plugin'
import { mergeSlots, type PluginPart, type PluginSlots } from '../frame/plugin-slots'
import type { PluginAreaCount } from '../frame/ribbon-counts'
import { userPaneKinds, type PaneKindHost } from './user-pane-kinds'

/**
 * Lädt die Umsetzung der Fähigkeit `name` aus dem Bündel von `id`: so, wie das Bündel sie gibt, oder keine (lädt
 * nicht, läuft nicht, nennt sie nicht; die beiden ersten meldet der Store selbst).
 */
type CapabilityLoader = (id: string, name: RendererCapabilityName) => Promise<unknown>

type Log = { error(message: string): void }

/** Was der Stellvertreter braucht: Protokoll, Reaktivität und wem er meldet, dass die Fähigkeit im Bündel fehlt. */
interface StandInUsing {
  /** Alte Verweise dürfen auch nach erneuter Anmeldung keine Aufrufe mehr annehmen. */
  readonly current: () => boolean
  readonly log: Log
  readonly reactivity: StandInReactivity
  /** Das Bündel lud, nennt die Fähigkeit aber nicht oder nicht passend. */
  readonly invalid: () => void
}

/** Was der Stellvertreter von Vue braucht: eine reaktive Zelle und eine asynchrone Komponente. */
export interface StandInReactivity {
  cell<T>(): { value: T | undefined }
  lazyComponent(load: () => Promise<object>): object
}
type Method = (...args: readonly unknown[]) => unknown

const unavailable = { reason: 'unavailable' } as const
/** Was eine Komponente zeigt, die das Bündel nicht hat: nichts. */
const nothing = { render: () => null }

const rendererNames = (plugin: UserPlugin): RendererCapabilityName[] =>
  (plugin.capabilities ?? []).filter(
    (name): name is RendererCapabilityName =>
      userMayOffer(name) && (capabilities as Readonly<Record<string, CapabilitySpec>>)[name]?.renderer !== undefined
  )

/** Der Stellvertreter der Fähigkeit `name`: lädt beim ersten Gebrauch, einmal. */
export function userCapabilityStandIn<N extends RendererCapabilityName>(
  name: N,
  load: () => Promise<unknown>,
  { log, reactivity, invalid, current }: StandInUsing
): ImplOf<N, 'renderer'> {
  const side = (capabilities[name] as { renderer: CapabilitySide }).renderer
  const loaded = reactivity.cell<Readonly<Record<string, unknown>>>()
  let loading: Promise<Readonly<Record<string, unknown>> | undefined> | undefined
  const ensure = () =>
    (loading ??= load().then((raw) => {
      if (!current()) return undefined
      const impl = checkedImpl(name, 'renderer', raw, log) as Readonly<Record<string, unknown>> | undefined
      if (raw !== undefined && impl === undefined) invalid()
      loaded.value = impl
      return impl
    }))
  async function activeImpl() {
    if (!current()) return undefined
    const impl = await ensure()
    return current() ? impl : undefined
  }
  const standIn: Record<string, unknown> = {}
  for (const [method, spec] of Object.entries(side.methods))
    standIn[method] = spec.sync
      ? (...args: readonly unknown[]) => {
          if (!current()) return unavailable
          const impl = loaded.value
          if (impl) return (impl[method] as Method)(...args)
          void ensure()
          return unavailable
        }
      : async (...args: readonly unknown[]) => {
          const impl = await activeImpl()
          return impl ? (impl[method] as Method)(...args) : unavailable
        }
  for (const component of side.components ?? [])
    standIn[component] = reactivity.lazyComponent(async () => {
      return ((await activeImpl())?.[component] as object) ?? nothing
    })
  return standIn as ImplOf<N, 'renderer'>
}

/** Was der Store für die Behälter gibt (erweiterungen/29): Hüllen, die beim Öffnen laden, und den Zähler. */
export interface UserContainers {
  /** Die Hülle der Liste des Bereichs `own` von `id` (im Register `<id>.<bereich>`). */
  list(id: string, own: string): object
  /** Die Hülle des eigenen Abschnitts in den Einstellungen. */
  section(id: string): object
  /** Der Zähler des Bereichs `own` von `id`, gelesen (`readCount`); vor dem Laden `undefined`. */
  count(id: string, own: string): PluginAreaCount | undefined
}

/** Die Beiträge zu den Behältern aus dem Manifest: Listen und Zähler je Ribbon-Bereich, der eigene Abschnitt. */
function containersOf(plugin: UserPlugin, containers: UserContainers, settingsSection: boolean): PluginSlots {
  const areas = Object.keys(plugin.ribbonAreas ?? {})
  return {
    ...mergeSlots([]),
    sidebarLists: areas.map((own) => [nameIn(plugin, own), containers.list(plugin.id, own)] as const),
    ribbonCounts: Object.fromEntries(
      areas.map((own) => [nameIn(plugin, own), () => containers.count(plugin.id, own) ?? {}] as const)
    ),
    settingsSections: settingsSection ? { [plugin.id]: containers.section(plugin.id) } : {}
  }
}

/**
 * Der Teil einer Nutzer-Erweiterung: ihre Beiträge zu den Behältern (`containers`, erweiterungen/29), je angebotener
 * Renderer-Fähigkeit ihr Stellvertreter und je Inhaltsart ihre Ansicht (mit `paneKinds`, erweiterungen/24).
 * `settingsSection`: das Flag aus dem Manifest.
 */
export const userSlotOf = (
  plugin: UserPlugin,
  load: CapabilityLoader,
  using: {
    current: () => boolean
    log: Log
    reactivity: StandInReactivity
    invalid: (id: string, name: string) => void
    containers: UserContainers
    paneKinds?: PaneKindHost
  },
  settingsSection = false
): PluginPart => ({
  id: plugin.id,
  slots: {
    ...containersOf(plugin, using.containers, settingsSection),
    paneKinds: using.paneKinds ? userPaneKinds(plugin, using.paneKinds) : []
  },
  capabilities: Object.fromEntries(
    rendererNames(plugin).map((name) => [
      name,
      userCapabilityStandIn(name, () => load(plugin.id, name), {
        ...using,
        invalid: () => using.invalid(plugin.id, name)
      })
    ])
  )
})
