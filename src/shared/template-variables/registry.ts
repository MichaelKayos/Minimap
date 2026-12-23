/**
 * Das Verzeichnis aller Vorlagenvariablen (ADR 0046): jede einmal, mit Namen
 * in de und en, Beschreibung im Katalog der UI, Kontext, Orten und Resolver.
 * Eine neue Variable ist ein Eintrag in einer der Dateien je Kontext und ein
 * Text unter `templateVariables` im Katalog; `registry.test.ts` prüft jeden.
 */
import { appVariables } from './app'
import { environmentVariables } from './environment'
import { epicVariables } from './epic'
import { featureVariables } from './feature'
import { gitVariables } from './git'
import { providerVariables } from './provider'
import { setupVariables } from './setup'
import { ticketVariables } from './ticket'
import type { TemplateUseId, TemplateVariable } from './types'
import { worktreeVariables } from './worktree'

export const templateVariables: readonly TemplateVariable[] = [
  ...ticketVariables,
  ...featureVariables,
  ...epicVariables,
  ...worktreeVariables,
  ...gitVariables,
  ...environmentVariables,
  ...setupVariables,
  ...appVariables,
  ...providerVariables
]

const byName = new Map<string, TemplateVariable>(
  templateVariables.flatMap((variable) =>
    [variable.names.de, variable.names.en, ...(variable.aliases ?? [])].map((name) => [name, variable] as const)
  )
)

/** Die Variable zu einem Namen (de, en oder Alias), wenn sie in `use` gilt. */
export function variableFor(name: string, use: TemplateUseId): TemplateVariable | undefined {
  const variable = byName.get(name)
  return variable?.uses.some((entry) => entry.use === use) ? variable : undefined
}

/** Die Pflichtplatzhalter einer Vorlage, in der Reihenfolge des Verzeichnisses. */
export const requiredVariables = (use: TemplateUseId): readonly TemplateVariable[] =>
  templateVariables.filter((variable) => variable.uses.some((entry) => entry.use === use && entry.required))
