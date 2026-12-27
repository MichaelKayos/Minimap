/**
 * Vertrag der Einrichtung im Projekt (mcp-server/08, Q11 bis Q13, Q23; ADR 0028): der Stand der eigenen Einträge in
 * den Projektdateien der Agenten für die Umgebung des Fensters, mit den Diffs, und das Schreiben nach Bestätigung. Nur
 * Fenster (die Gruppe „MCP-Server“ der Einstellungen); die Umgebung ist die des Fensters, nie ein Pfad aus der Anfrage.
 */
import * as v from 'valibot'
import {
  PROJECT_AGENT_FILES,
  PROJECT_ENTRY_STATES,
  PROJECT_SETUP_REASONS,
  type ProjectSetupCommand,
  type ProjectSetupResult,
  type ProjectSetupStatus
} from '../mcp/project-setup'
import { none, request, schemaOf } from './define'
import { diffView } from './git'

const file = v.picklist(PROJECT_AGENT_FILES)
const entryState = v.picklist(PROJECT_ENTRY_STATES)
const version = v.pipe(v.string(), v.maxLength(128))

const status = schemaOf<ProjectSetupStatus>()(
  v.union([
    v.object({ reason: v.literal('folder-not-open') }),
    v.object({
      files: v.array(
        v.variant('state', [
          v.object({
            file,
            state: v.literal('ready'),
            exists: v.boolean(),
            version,
            entries: v.object({ extensions: entryState, inbox: entryState }),
            setUp: v.nullable(diffView),
            remove: v.nullable(diffView)
          }),
          v.object({ file, state: v.literal('invalid') })
        ])
      )
    })
  ])
)

const command = schemaOf<ProjectSetupCommand>()(
  v.strictObject({ file, action: v.picklist(['set-up', 'remove']), version, replace: v.boolean() })
)

const result = schemaOf<ProjectSetupResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(PROJECT_SETUP_REASONS) })])
)

export const mcpProject = {
  /** Je Projektdatei der Stand und die Diffs, oder kein Ordner offen. Liest nur. */
  status: request('mcp-project.status', { in: none, out: status, reads: true }),
  /** „Einrichten“ oder „Entfernen“ nach dem Diff, gegen den Stand des gezeigten Diffs. */
  apply: request('mcp-project.apply', { in: command, out: result })
}
