/** Die Hilfe von `claude auth` (gemessen mit 2.1.357, gekürzt), wahlweise ohne einzelne Befehle oder `--console`. */
export const authHelp = (commands: readonly string[] = ['login', 'logout', 'status']): string =>
  [
    'Usage: claude auth [options] [command]',
    '',
    'Manage authentication',
    '',
    'Options:',
    '  -h, --help        Display help for command',
    '',
    'Commands:',
    '  help [command]    display help for command',
    ...commands.map((command) => `  ${command} [options]   Something about login and logout`)
  ].join('\n')

export const loginHelp = (console = true): string =>
  [
    'Usage: claude auth login [options]',
    '',
    'Sign in to your Anthropic account',
    '',
    'Options:',
    ...(console ? ['  --console        Use Anthropic Console (API usage billing)'] : []),
    '  --claudeai       Use Claude subscription (default)'
  ].join('\n')

/** Ältere CLI ohne `auth`: Sie zeigt ihre allgemeine Hilfe. */
export const GENERAL_HELP = 'Usage: claude [options] [command] [prompt]\n\nCommands:\n  login   x\n  logout  x\n'
