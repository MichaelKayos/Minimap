/**
 * Vertrag für den Katalog der Vorlagenvariablen (cli-aufrufe/38): die Beispielwerte aus der aktuellen Umgebung, nur
 * lesend. Ticket, Feature, Epic und Konfiguration hat die Oberfläche schon; hier nur, was der Hauptprozess liest.
 */
import * as v from 'valibot'
import type { TemplateExample } from '../template-variables/types'
import { none, request, schemaOf } from './define'

const branchAndBase = { branch: v.string(), base: v.string() }

const templateExample = schemaOf<TemplateExample>()(
  v.object({
    environment: v.object({ name: v.string(), path: v.string() }),
    date: v.string(),
    git: v.optional(v.object(branchAndBase)),
    worktree: v.optional(v.object({ name: v.string(), ...branchAndBase }))
  })
)

export const templateVariables = {
  /** Umgebung, Datum, Branch und Basis des Fensters; ohne Repository ohne `git`, im Worktree als `worktree`. */
  example: request('template-variables.example', { in: none, out: templateExample, reads: true })
}
