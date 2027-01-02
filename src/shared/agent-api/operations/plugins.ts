/** Welche Erweiterungen stehen im Projekt des Aufrufers bereit? Jede Zeile beschreibt eine Instanz ohne Pfade oder interne Instanzkennung. */
import * as v from 'valibot'
import { cliName } from '../../plugins/cli-name'
import { FAILURE_REASONS } from '../../plugins/failure'
import { PLUGIN_LIFECYCLE } from '../../plugins/lifecycle'
import { defineOperation } from '../define-operation'

const plugin = v.strictObject({
  id: cliName,
  scope: v.picklist(['core', 'profile', 'project']),
  lifecycle: v.picklist(PLUGIN_LIFECYCLE),
  reason: v.optional(v.picklist([...FAILURE_REASONS, 'off', 'needs', 'cycle', 'untrusted', 'safe-mode']))
})

export const pluginsList = defineOperation({
  id: 'plugins.list',
  useCase: 'list-plugins',
  access: 'see',
  effect: 'read',
  needsApp: true,
  input: v.strictObject({}),
  output: v.strictObject({ plugins: v.array(plugin) }),
  reasons: { unavailable: 'other' },
  description:
    'List core, profile and project plugins visible in your project without starting them. Each entry gives its ID, scope and lifecycle. ' +
    'A reason takes precedence over the lifecycle when a plugin is blocked or failed. unavailable: no plugin service.'
})

export type PluginList = v.InferOutput<typeof pluginsList.output>
