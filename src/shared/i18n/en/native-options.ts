export const nativeOptions = {
  providerDefault: 'Provider default',
  usage: 'Context used',
  measure: {
    states: {
      reported: 'Reported',
      estimated: 'Estimated',
      'last-known': 'Last known',
      unknown: 'Unknown'
    },
    origin: 'Source',
    measuredAt: 'Time',
    tokens: (used: string, limit: string) => `${used} of ${limit} tokens`,
    free: (free: string) => `${free} free`,
    hints: { 1: 'Context is filling up', 2: 'Compaction or handoff recommended', 3: 'Little context left' },
    parts: 'Shares',
    part: { instructions: 'Instructions', skills: 'Skills', files: 'Files', conversation: 'Conversation' },
    remove: (name: string) => `Remove ${name} from the draft`,
    quote: 'Quote'
  },
  change: {
    write: 'Create or overwrite the entire file',
    edit: 'Replace one occurrence',
    replaceAll: 'Replace all occurrences'
  },
  context: 'Context',
  model: 'Model',
  effort: 'Effort',
  efforts: { default: 'Default', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Very high', max: 'Maximum' },
  thinking: { title: 'Thinking', off: 'off', on: 'on', chip: (state: string) => `Thinking ${state}` },
  access: 'Permissions',
  fileApproval: 'File approval',
  askFirst: 'Ask first',
  askCommands: 'Allow requests for individual shell commands',
  shellWarning:
    'Each new command needs your approval. It runs with your user permissions and can change or delete files outside the working folder.',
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
    full: 'No prompts'
  },
  workspaceHint:
    'For one task, the agent can change files and run commands without asking again. Writes are limited to the working folder. Network access is disabled.',
  autoEditHint:
    'For one task, Claude can change files in the working folder without asking. Shell commands stay blocked.',
  bypassHint:
    'For one task, Claude makes changes and runs shell commands without asking. File tools stay limited to the working folder; commands run with your user rights and can reach beyond it. Only choose this in projects you trust.',
  // Bestätigung von „Ohne Rückfragen“ an Ort und Stelle (cli-aufrufe/40): Zustand als Wort, die zwei Knöpfe.
  fullConfirmation: { pending: 'Confirmation pending', confirm: 'Confirm', cancel: 'Cancel' },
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
    '“Allow once” applies only to the action shown, “Allow for this session” to all file changes except files with credentials, until the session closes.',
  commandScope: '“Allow for this session” applies to exactly this command until the session closes.',
  toolScope: (name: string) =>
    `“Allow once” applies only to the action shown, “Allow for this session” to all calls of ${name} until the session closes.`,
  systemPrompt: 'System prompt',
  facts: {
    local: 'local',
    cloud: 'Cloud',
    chatOnly: 'Chat only',
    tokens: (input: string, output: string) => `${input} in · ${output} out`
  },
  choose: 'Select an answer'
}
