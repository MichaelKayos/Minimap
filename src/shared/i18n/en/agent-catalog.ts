import type { Messages } from '../de'

export const agentCatalog: Messages['agentCatalog'] = {
  kinds: { call: 'Call', stream: 'Stream' },
  effects: { read: 'reads', navigate: 'shows', write: 'changes' },
  traits: {
    humanOnly: 'human only',
    mcpTool: 'MCP tool',
    stable: 'stable',
    destructive: 'deletes for good'
  },
  fields: { input: 'Input', output: 'Output', snapshot: 'Snapshot', change: 'Change', reasons: 'Reasons' },
  outputOnRequest: 'The schema of the answer comes with "output": true, on the CLI with --output.'
}
