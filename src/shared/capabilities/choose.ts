/**
 * Wer eine Fähigkeit anbietet (erweiterungen/26, Entscheidung 5): eine Wahl für Hauptprozess, Fenster und Liste der
 * Erweiterungen, aus denselben Daten (`capabilities` der Erweiterungen in der Folge des Registers, Kern vor Nutzer)
 * und denselben laufenden. Bei „ein Anbieter“ gilt der erste der Folge; die übrigen laufenden „stehen zurück“. Bei
 * „viele“ gelten alle. Eine Erweiterung, die nicht läuft, bietet nichts und steht nicht zurück; nach ihrem Abschalten
 * gilt ohne Neustart der nächste (Q11).
 *
 * Dieselbe `id` zweimal (etwa eine Nutzer-Erweiterung aus Nutzerdaten und Ordner, erweiterungen/19) zählt einmal: Sie
 * steht nie hinter sich selbst zurück.
 */
import { capabilityRules } from '.'

interface Offering {
  readonly id: string
  readonly capabilities?: readonly string[] | undefined
}

interface Chosen {
  /** Je Fähigkeit ihre Anbieter, die gelten, in der Folge der Liste. */
  readonly providers: ReadonlyMap<string, readonly string[]>
  /** Je Erweiterung die Fähigkeiten, bei denen sie zurücksteht. */
  readonly standingBy: ReadonlyMap<string, readonly string[]>
}

export function chooseProviders(
  plugins: readonly Offering[],
  running: ReadonlySet<string>,
  rules: Readonly<Record<string, 'one' | 'many'>> = capabilityRules
): Chosen {
  const providers = new Map<string, string[]>()
  const standingBy = new Map<string, string[]>()
  /** Die Fähigkeit `name` von `id`: gilt, oder steht bei „ein Anbieter“ hinter einem früheren zurück. */
  const offer = (id: string, name: string) => {
    const chosen = providers.get(name) ?? []
    if (rules[name] === 'one' && chosen.length > 0) standingBy.set(id, [...(standingBy.get(id) ?? []), name])
    else providers.set(name, [...chosen, id])
  }
  const counted = new Set<string>()
  for (const { id, capabilities = [] } of plugins) {
    if (counted.has(id) || !running.has(id)) continue
    counted.add(id)
    for (const name of new Set(capabilities)) if (rules[name]) offer(id, name)
  }
  return { providers, standingBy }
}
