/**
 * Einstellungen, Sprache und Prompttexte im Zusammenbau (cli-aufrufe/17): ein Dienst `createPrompts` für die Routen
 * der Einstellungen und für jeden Weg, der Texte aus dem Katalog nimmt. Nur einer: Er merkt sich die Abweichungen,
 * ein zweiter sähe eine gespeicherte Abweichung erst nach dem Neustart.
 */
import { createLanguage } from '../i18n'
import type { Broadcast } from '../page/publish'
import type { AppShell } from '../ports/app-shell'
import type { Logger } from '../ports/logger'
import type { Profile } from '../ports/profile'
import { createPrompts } from '../prompts'
import { createSettings } from '../settings'
import type { AppParts } from './app-parts'

/** `broadcast` erst beim Melden gefragt: Die Fenster entstehen nach den Einstellungen. */
export function settingsParts(
  {
    profile,
    log,
    shell,
    parts
  }: {
    profile: Pick<Profile, 'settings' | 'calls'>
    log: Pick<Logger, 'error' | 'info' | 'warn'>
    shell: Pick<AppShell, 'preferredLanguages'>
    parts: Pick<AppParts, 'fixedLanguage'>
  },
  broadcast: () => Broadcast
) {
  const settings = createSettings({
    store: profile.settings,
    broadcast: (entry, value) => broadcast()(entry, value),
    log
  })
  const language = createLanguage(settings, () => shell.preferredLanguages(), parts.fixedLanguage)
  const prompts = createPrompts({ file: profile.calls.prompts, language: () => language.chosenLanguage(), log })
  return { settings, language, prompts }
}
