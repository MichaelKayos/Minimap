import * as v from 'valibot'
import { agentIdSchema, clientIdSchema } from '@src/shared/agent-api/caller'
import type { WindowGrant, WindowRequest } from '@src/shared/agent-api/access-overview'

/** Aufrufer und Einträge für die Tests der Oberfläche des Zugriffs (agenten-zugriff/17). */
export const codex = { kind: 'client' as const, clientId: v.parse(clientIdSchema, 'codex') }
export const reviewer = { kind: 'agent' as const, agentId: v.parse(agentIdSchema, 'reviewer') }

export const grantOf = (fields: Partial<WindowGrant> = {}): WindowGrant => ({
  holder: codex,
  name: 'codex',
  level: 'see',
  until: 'app',
  preGranted: false,
  ...fields
})

export const requestOf = (fields: Partial<WindowRequest> = {}): WindowRequest => ({
  holder: codex,
  name: 'codex',
  level: 'control',
  since: Date.UTC(2026, 11, 20, 9, 30),
  ...fields
})
