/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): die eingebauten Sitzungsvorlagen (`builtinTemplates` in
 * `shared/workflow/builtin-templates.ts`), gefüllt mit `fillPrompt` (`shared/workflow/prompt.ts`) für ihren ersten
 * Einstieg, in de und en. Darin auch die Texte aus dem Katalog der UI: `workflow.delivery.explainChanges` (in
 * „Umsetzen“) und `reworkPrompt` („Nacharbeit“). „Clickdummy“ (`prototype`) hat nur Bausteine.
 */
import { describe, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fillBausteine } from '@src/shared/template-variables/bausteine'
import type { Language } from '@src/shared/i18n'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { fillPrompt, type PromptSubject } from '@src/shared/workflow/prompt'
import type { TemplateEntry } from '@src/shared/workflow/templates'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const feature = { title: 'Anmeldung', path: entryPath('.scratch/anmeldung'), hasSpec: true }
const ticket = (type: string) => ({
  path: '.scratch/anmeldung/issues/01-login.md',
  type,
  status: 'ready-for-agent',
  stage: 'build',
  references: ['docs/login.md', 'src/login.ts']
})

const bugTicket: PromptSubject = { kind: 'ticket', ticket: ticket('bug'), feature }
const taskTicket: PromptSubject = { kind: 'ticket', ticket: ticket('task'), feature }
const SUBJECTS: Partial<Record<TemplateEntry, PromptSubject>> = {
  'bug-ticket': bugTicket,
  'new-bug': bugTicket,
  'auto-bug-ticket': bugTicket,
  ticket: taskTicket,
  'new-ticket': taskTicket,
  'auto-ticket': taskTicket,
  'new-feature': {
    kind: 'feature',
    feature: {
      title: 'Anmeldung',
      path: '.scratch/anmeldung',
      description: 'Ein Login mit Passkey.',
      ticket: '.scratch/anmeldung/issues/01-erstes-konzept.md'
    }
  },
  'feature-session': { kind: 'board', feature },
  'epic-session': {
    kind: 'epic',
    epic: { id: 'konto', title: 'Konto', description: 'Alles rund ums Konto.', features: [feature] }
  },
  session: { kind: 'session', file: '@docs/notiz.md' },
  worktree: { kind: 'worktree', worktree: { name: 'terminal-35', branch: 'minimap/terminal-35', base: 'main' } }
}
const subjectFor = (entry: TemplateEntry): PromptSubject | undefined => SUBJECTS[entry]

describe.each<Language>(['de', 'en'])('eingebaute Sitzungsvorlagen (%s)', (language) => {
  it.each(builtinTemplates(language, config).map((template) => [template.id, template] as const))(
    '%s',
    (id, template) => {
      const subject = subjectFor(template.entries[0]!)
      // „Clickdummy“ hat keinen Gegenstand; das Studio setzt nur die Bausteine ein (cli-aufrufe/23).
      const text = subject
        ? fillPrompt(template.prompt, subject, config, language)
        : fillBausteine(template.prompt, catalogueTexts(language))
      expectGolden(`session-templates/${id}.${language}.txt`, text)
    }
  )

  // Ohne `adoptPrompts` gelten die Vorgaben aus `prompt.ts` statt `prompt`, `featurePrompt` und `boardPrompt` der
  // Konfiguration (cli-aufrufe/23: Sie nehmen Bausteine, ihr gefüllter Text bleibt gleich).
  it.each(['ticket-bearbeiten', 'feature-klaeren', 'feature-testen'])('%s mit der Vorgabe', (id) => {
    const template = builtinTemplates(language, config, false).find((entry) => entry.id === id)!
    const text = fillPrompt(template.prompt, subjectFor(template.entries[0]!)!, config, language)
    expectGolden(`session-templates/${id}-vorgabe.${language}.txt`, text)
  })
})
