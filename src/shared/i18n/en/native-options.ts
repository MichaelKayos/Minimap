export const nativeOptions = {
  providerDefault: 'Provider default',
  usage: 'Context used',
  tokens: (used: string, limit: string) => `${used} of ${limit} tokens · last reported`,
  noUsage: 'The provider has not reported context usage yet.',
  change: {
    write: 'Create or overwrite the entire file',
    edit: 'Replace one occurrence',
    replaceAll: 'Replace all occurrences'
  },
  context: 'Context',
  model: 'Model',
  effort: 'Effort',
  efforts: { default: 'Default', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Very high', max: 'Maximum' },
  access: 'Permissions',
  fileApproval: 'File approval',
  askFirst: 'Ask first',
  askCommands: 'Allow requests for individual shell commands',
  shellWarning:
    'Each command needs your one-time approval. It runs with your user permissions and can change or delete files outside the working folder.',
  fileApprovalHint:
    'With file approval, the agent asks before each file change in the working folder. Shell commands are disabled.',
  selection: 'Model and effort',
  close: 'Close',
  unknown: 'Unconfirmed',
  provider: 'Provider',
  cwd: 'Working folder',
  branch: 'Branch',
  phase: 'Phase',
  references: 'Draft references',
  none: 'No references',
  profiles: {
    'read-only': 'Read only',
    approval: 'With approval',
    workspace: 'Workspace access',
    bypass: 'No prompts'
  },
  workspaceHint:
    'For one task, the agent can change files and run commands without asking again. Writes are limited to the working folder. Network access is disabled.',
  autoEditHint:
    'For one task, Claude can change files in the working folder without asking. Shell commands stay blocked.',
  bypassHint:
    'For one task, Claude makes changes and runs shell commands without asking. File tools stay limited to the working folder; commands run with your user rights and can reach beyond it. Only choose this in projects you trust.',
  modelFixed: 'The model is fixed for this session. Another model means a new session.',
  locked: 'You can change permissions once the current task ends.',
  unavailable: 'The runtime has not confirmed the safeguards required for changes.',
  denied: 'The task could not start with the selected permissions. Confirmed permissions remain unchanged.',
  adjusted: 'This model does not support the previous effort. The provider default was selected.',
  unset: 'The previous effort is unavailable. The provider has not confirmed a default.',
  expired: 'The request has expired.',
  accepted: 'Allowed once',
  acceptedSession: 'Allowed for this session',
  rejected: 'Declined',
  answered: 'Answered',
  resolved: 'Request resolved',
  single: 'This decision applies only to the action shown.',
  sessionScope:
    '“Allow once” applies only to the action shown, “Allow for this session” to all file changes until the session closes.',
  toolScope: (name: string) =>
    `“Allow once” applies only to the action shown, “Allow for this session” to all calls of ${name} until the session closes.`,
  systemPrompt: 'System prompt',
  facts: {
    local: 'local',
    chatOnly: 'Chat only',
    tokens: (input: string, output: string) => `${input} in · ${output} out`
  },
  choose: 'Select an answer'
}
