/**
 * Je Renderer-Teil einer Erweiterung ein Effekt-Bereich (erweiterungen/03, Architektur §4): Was ihre Fabriken
 * anlegen (`watch`, `computed`, Abos aus Composables), gehört ihm und endet mit ihm. Abschalten (`stop`) gibt
 * alles frei, ohne Neustart (Q11); ihre Befehle tun danach nichts mehr. Im Setup der Umgebung gerufen, endet jeder
 * Bereich spätestens mit ihr.
 *
 * Mit `running` folgt der Bereich dem Schalter der Liste (erweiterungen/07): Geht eine Erweiterung aus, endet ihr
 * Bereich und `stopped` erfährt es (etwa um ihre offene Seite zu schließen); geht sie wieder an, laufen ihre
 * Fabriken in einem neuen Bereich.
 */
import { effectScope, getCurrentScope, onScopeDispose, watch, type EffectScope } from 'vue'
import { nameIn, type Plugin, type PluginOrigin } from '../../../shared/plugins/define'
import { isSimplePage } from '../frame/pages'
import { useSidebarActions } from './use-sidebar-actions'

/** Was der Host vom Renderer-Teil braucht; die Teile selbst importiert nur der Rahmen (Zone `renderer-plugins`). */
interface PluginCommandsPart {
  readonly plugin: { readonly id: string; readonly origin?: PluginOrigin }
  readonly commands: Readonly<Record<string, () => () => void>>
}

interface PluginScopes {
  /** Die Handler aller Befehle des Fensters, mit dem Namen im Register (`nameIn`). */
  readonly commands: Readonly<Record<string, () => void>>
  /** Je laufender Erweiterung (`id`) ihr Bereich. */
  readonly scopes: ReadonlyMap<string, EffectScope>
}

interface SwitchOptions {
  /** Die Erweiterungen, die laufen sollen; ohne Angabe alle. */
  running?: () => ReadonlySet<string>
  /** Eine Erweiterung ging aus oder ist es beim Anlegen schon (etwa um ihre offene Seite zu schließen). */
  stopped?: (id: string) => void
}

export function usePluginScopes(parts: readonly PluginCommandsPart[], options: SwitchOptions = {}): PluginScopes {
  const scopes = new Map<string, EffectScope>()
  const handlers = new Map<string, () => void>()
  const commands: Record<string, () => void> = {}
  for (const { plugin, commands: factories } of parts)
    for (const id of Object.keys(factories)) {
      const name = nameIn(plugin, id)
      commands[name] = () => {
        if (scopes.get(plugin.id)?.active) handlers.get(name)?.()
      }
    }

  function start({ plugin, commands: factories }: PluginCommandsPart): void {
    // Ohne Elternbereich: Ein später angelegter gehörte sonst dem, der gerade läuft; er endet mit `onScopeDispose`.
    const scope = effectScope(true)
    scopes.set(plugin.id, scope)
    scope.run(() => {
      for (const [id, factory] of Object.entries(factories)) handlers.set(nameIn(plugin, id), factory())
    })
  }

  function stop(id: string): void {
    scopes.get(id)?.stop()
    scopes.delete(id)
  }

  /** Gleicht eine Erweiterung mit dem Schalter ab; ist sie aus, erfährt es `stopped` (beim ersten Mal immer). */
  function align(part: PluginCommandsPart, on: boolean, first: boolean): void {
    const { id } = part.plugin
    if (on && !scopes.get(id)?.active) return start(part)
    if (on || (!scopes.has(id) && !first)) return
    stop(id)
    options.stopped?.(id)
  }

  let first = true
  function apply(running: ReadonlySet<string> | undefined): void {
    for (const part of parts) align(part, running?.has(part.plugin.id) ?? true, first)
    first = false
  }

  const { running } = options
  if (running) watch(running, apply, { immediate: true })
  else apply(undefined)
  if (getCurrentScope()) onScopeDispose(() => [...scopes.keys()].forEach(stop))
  return { commands, scopes }
}

/**
 * Die Befehle des Fensters einer Erweiterung aus ihren Daten (`opens`, erweiterungen/19): je Befehl mit `window: true`
 * und einer eigenen Seite eine Fabrik, die im Bereich der Erweiterung den Handler baut. So bringt kein Renderer-Teil
 * Code für seine Befehle mit. Befehle der Oberfläche (`uiCommands`) mit `opens: { settings: true }` bekommen ihren
 * Handler in der Suche (`settingsOpeners`, erweiterungen/32).
 */
export function opensCommands(plugin: Plugin): Readonly<Record<string, () => () => void>> {
  return Object.fromEntries(
    Object.entries(plugin.menuCommands).flatMap(([id, { window, opens }]) => {
      const page = typeof opens === 'string' ? nameIn(plugin, opens) : undefined
      if (!window || !isSimplePage(page)) return []
      const factory = () => {
        const actions = useSidebarActions()
        return () => void actions.openPage(page)
      }
      return [[id, factory] as const]
    })
  )
}
