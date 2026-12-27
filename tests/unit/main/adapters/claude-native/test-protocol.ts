export const help =
  '--print --safe-mode --restricted --settings --setting-sources --strict-mcp-config --mcp-config --no-chrome --tools --disallowedTools --disable-slash-commands --permission-mode --permission-prompt-tool --verbose --include-partial-messages --input-format --output-format stream-json --model --effort --resume --session-id'

export function probe(args: readonly string[], stdout: (part: string) => void, version = '2.1.346', text = help) {
  if (args.includes('--version')) stdout(version + ' (Claude Code)')
  else if (args.includes('--help')) stdout(text)
  else return false
  return true
}
