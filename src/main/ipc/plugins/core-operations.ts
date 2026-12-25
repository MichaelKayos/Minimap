/**
 * Operationen der Agenten-API aus einem Haupt-Teil (agenten-zugriff/24): Nennen die Daten Operationen, verlangt
 * `defineMainPlugin` je Operation ihren Handler, wie `OperationHandlers` im Kern. Angemeldet werden Stellvertreter;
 * der erste Aufruf startet die Erweiterung. Ob sie für eine Umgebung an ist (`operationsOn`), liest nur Teile des
 * Kerns und startet nichts: Eine Liste der Werkzeuge lässt keinen Code der Erweiterung laufen.
 */
import type { AgentOperation } from '../../../shared/agent-api/define-operation'
import type { AbsolutePath } from '../../../shared/brands'
import type { Plugin } from '../../../shared/plugins/define'
import type { OperationHandler, OperationHandlers, OperationOffer } from '../../agent-api'
import type { Disposable } from '../../ports/disposable'

/** Die Handler aus `own`; als Methode, damit ein Teil mit eigenem `own` in die Liste aller passt. */
export type OperationFactory<O, H = Readonly<Record<string, OperationHandler>>> = {
  bivariant(own: O): H
}['bivariant']

/** Die Wahl je Umgebung, gelesen aus den Teilen des Kerns. */
export interface OperationsOn<Core> {
  enabled(core: Core, environment: AbsolutePath): boolean
  /** Meldet, dass sich die Wahl einer Umgebung geändert hat; laufende Sessions bekommen dann die neue Liste. */
  onChange?(core: Core, listener: () => void): Disposable
  /** Ein Satz für die Anweisung des Servers `minimap`, gelesen, wenn eine Session ihn startet. */
  instructions?(core: Core, environment: AbsolutePath): string | undefined
}

/** Nennen die Daten Operationen, ist je Operation ein Handler Pflicht; sonst gibt es keine. */
export type OperationsPart<P extends Plugin, O, Core> = [NonNullable<P['operations']>[number]] extends [never]
  ? { readonly operations?: never; readonly operationsOn?: never }
  : {
      readonly operations: OperationFactory<O, OperationHandlers<NonNullable<P['operations']>>>
      // `NoInfer`: Was die Erweiterung vom Kern braucht, sagen `fields` und `provides`, nicht dieser Ausschnitt.
      readonly operationsOn?: OperationsOn<NoInfer<Core>>
    }

interface LazyOperations<O extends object, Core> {
  operations: readonly AgentOperation[]
  make: OperationFactory<O>
  /** Startet die Erweiterung, wenn nötig; ohne `own` startete sie nicht. */
  activate: () => O | undefined
  on: OperationsOn<Core> | undefined
  core: () => Core
}

/** Die Anmeldung einer Erweiterung mit Stellvertretern; startet sie nicht, antworten sie `extension-off`. */
export function lazyOperations<O extends object, Core>(parts: LazyOperations<O, Core>): OperationOffer {
  const { activate, make, on, core } = parts
  const off = { reason: 'extension-off' } as const
  const made = new WeakMap<O, Readonly<Record<string, OperationHandler>>>()
  function handlerOf(id: string): OperationHandler | undefined {
    const own = activate()
    if (!own) return undefined
    const handlers = made.get(own) ?? make(own)
    made.set(own, handlers)
    return handlers[id]
  }
  const standIn = (id: string): OperationHandler => ({
    scope: async (request) => handlerOf(id)?.scope(request) ?? off,
    run: async (request) => handlerOf(id)?.run(request) ?? off
  })
  return {
    handlers: Object.fromEntries(parts.operations.map(({ id }) => [id, standIn(id)])),
    ...(on && { enabled: (environment) => on.enabled(core(), environment) }),
    ...(on?.onChange && { onChange: (listener) => on.onChange?.(core(), listener) ?? { dispose: () => undefined } }),
    ...(on?.instructions && { instructions: (environment) => on.instructions?.(core(), environment) })
  }
}
