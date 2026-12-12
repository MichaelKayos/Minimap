// Ersatzprogramm für einen Print-Turn, von Node mit genau den Argumenten des Adapters gestartet.
export const inboxPrintFixture = String.raw`
const args = process.argv.slice(1)
const write = (value) => process.stdout.write(JSON.stringify(value) + '\n')
const badEnv = ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_BASE_URL'].some((name) => process.env[name])

if (args.includes('auth')) {
  write({ loggedIn: true, authMethod: badEnv ? 'api_key' : 'claude.ai', apiProvider: 'firstParty' })
} else {
  let prompt = ''
  process.stdin.setEncoding('utf8').on('data', (text) => (prompt += text))
  process.stdin.on('end', () => {
    const resume = args.includes('--resume')
    const sessionId = args[args.indexOf(resume ? '--resume' : '--session-id') + 1]
    if (prompt.includes('FEHLENDER_VERLAUF') && resume) {
      process.stderr.write('No conversation found with session ID: ' + sessionId + '\n')
      process.exitCode = 1
      return
    }
    write({ type: 'system', subtype: 'init', session_id: sessionId })
    if (prompt.includes('WARTE')) {
      setInterval(() => undefined, 60_000)
      return
    }
    if (prompt.includes('RATENLIMIT')) {
      write({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected' } })
      write({ type: 'result', is_error: true, session_id: sessionId, errors: ['API Error: 429 Too Many Requests'] })
      process.exitCode = 1
      return
    }
    write({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed' } })
    write({ type: 'stream_event', event: { delta: { type: 'text_delta', text: 'Grüße' } } })
    const mode = args[args.indexOf('--permission-mode') + 1]
    const tools = args.includes('--tools') ? args[args.indexOf('--tools') + 1] : ''
    const settings = JSON.parse(args[args.indexOf('--settings') + 1])
    const detail = {
      stdin: prompt,
      mode,
      tools,
      settings,
      model: args.includes('--model') ? args[args.indexOf('--model') + 1] : null,
      effort: args.includes('--effort') ? args[args.indexOf('--effort') + 1] : null,
      contextOnArgv: args.some((arg) => arg.includes('Gespraech')),
      badEnv
    }
    write({
      type: 'result',
      is_error: false,
      session_id: sessionId,
      permission_denials: prompt.includes('FREIGABE') ? [{ tool_name: 'Write' }] : [],
      structured_output: { kind: 'reply', body: JSON.stringify(detail) }
    })
  })
}
`
