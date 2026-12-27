/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): die erste Nachricht der Einrichtungs-Session, Vorlage
 * `init-session` (`shared/setup/content/{de,en}/init-session.md`), mit eingesetzten Platzhaltern wie `initPrompt` in
 * `main/setup/setup.ts` (`resolveTemplates` in `shared/setup/decisions.ts`). Die übrigen Setup-Vorlagen sind Dateien
 * im Projekt, kein Prompt an ein Modell.
 */
import { it } from 'vitest'
import type { Language } from '@src/shared/i18n'
import { resolveTemplates } from '@src/shared/setup/decisions'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

it.each<Language>(['de', 'en'])('Einrichtungs-Session ohne eigene Vorlage (%s)', (language) => {
  const text = resolveTemplates({}, language, 'kundenportal', '.scratch')['init-session'].text
  expectGolden(`setup-templates/init-session.${language}.txt`, text)
})

it('Einrichtungs-Session mit eigener Vorlage des Nutzers, BOM und Platzhaltern', () => {
  const own = '\uFEFFRichte {{project}} ein, Tickets unter {{tickets}}. {{unbekannt}} bleibt stehen.'
  const text = resolveTemplates({ 'init-session': own }, 'de', 'kundenportal', '.scratch')['init-session'].text
  expectGolden('setup-templates/init-session-eigene.de.txt', text)
})
