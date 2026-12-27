/**
 * Was `claude auth` anbietet, gelesen aus der Hilfe der installierten CLI und nie aus ihrer Version (mehrere-konten/07,
 * Q17, D11), rein. Gemessen mit Claude Code 2.1.357.
 */
import type { LoginOptions } from '../accounts/login'

/** Kennt die CLI `auth` nicht, zeigt sie ihre allgemeine Hilfe; deren Befehle zählen nicht. */
const isHelpOf = (help: string, command: string) => new RegExp(`^Usage: claude ${command}\\b`, 'm').test(help)

const offers = (help: string, command: string) =>
  isHelpOf(help, 'auth') && new RegExp(`^\\s+${command}(?=\\s|$)`, 'm').test(help)

export const offersLogin = (authHelp: string): boolean => offers(authHelp, 'login')

/** `loginHelp`: die Hilfe von `claude auth login`; ohne lesbare bleibt nur die Anmeldung ohne Zusatz, das Abo. */
export function claudeLoginOptions(authHelp: string, loginHelp: string): LoginOptions {
  const console = isHelpOf(loginHelp, 'auth login') && /(?:^|\s)--console(?=\s|$)/m.test(loginHelp)
  return {
    methods: offersLogin(authHelp) ? ['subscription', ...(console ? (['console'] as const) : [])] : [],
    signOut: offers(authHelp, 'logout')
  }
}
