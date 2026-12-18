export const nativeExtensions = {
  inspect: 'Review server',
  propose: 'Ask agent for arguments',
  useReply: 'Use last reply',
  invalidReply: 'The latest completed reply must contain only a JSON object without credentials.',
  proposal: (name: string, fields: string) =>
    'Propose arguments for ' +
    name +
    '. Return only a JSON object. Do not execute anything or include credentials. Required fields have an asterisk.\n' +
    fields,
  requires: 'To use a local server, wait for the chat to be idle and choose Ask first for file changes and commands.',
  noText: 'No text output.',
  parameters: 'Fields marked * are required. Do not enter credentials.',
  title: 'MCP tools',
  back: 'Back to tools',
  start: 'Connect once and list tools',
  working: 'Checking…',
  cancel: 'Cancel',
  review: 'Review call',
  call: 'Approve and call once',
  input: 'Arguments (JSON object)',
  schema: 'Input schema',
  tool: 'Tool',
  result: 'Result',
  failed: 'Tool reported an error',
  add: 'Add result to draft',
  added: 'Added to draft',
  empty: 'No compatible tools returned.',
  partial: 'Some tools or output were omitted.',
  again: 'Check again',
  stdio:
    'Connecting and calling each start the displayed program with your user permissions. It can change files and access the network. Only approve programs you trust.',
  http: 'Connect to this local server. Only approve endpoints you trust. No credentials or browser cookies are sent.',
  confirm:
    'Verify the server, working folder and exact arguments. This tool may have effects outside your project. This approval is for one call only.',
  local: 'This output stays local unless you add it to your draft and send it.',
  reasons: {
    busy: 'A task or tool is running. Wait for it to finish.',
    denied: 'Check session ownership, project trust, sign-in and the selected permissions.',
    unavailable: 'Could not read the selected configuration or program.',
    unsupported:
      'Use the CLI for remote, authenticated or unsupported commands. Native calls support local programs and unauthenticated loopback MCP endpoints.',
    changed: 'The server, session or tool list changed. Check again.',
    invalid: 'Enter a JSON object without credentials or secret fields.',
    failed: 'Could not connect to this MCP server.',
    timeout: 'The connection timed out. Check the server before retrying.',
    canceled: 'Stopped waiting for the server.',
    unconfirmed: 'No confirmed result. A call may have run. Check before repeating.',
    'invalid-result': 'The server sent an unsupported response.'
  }
}
