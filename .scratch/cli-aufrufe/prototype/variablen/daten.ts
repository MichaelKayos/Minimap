/**
 * Daten des Clickdummys cli-aufrufe/37: der Kontext der Beispielwerte je Zustand (wie ihn beim Bau der Vertrag aus der
 * aktuellen Umgebung gibt) und eine Vorlage als Datei im Repository, deren Prompt bekannte, Bausteine und unbekannte
 * Variablen nennt. Umgebung, Feature und Ticket folgen den Beispieldaten (`tests/web/sample-data.ts`: Nordlicht,
 * Feature „Anmeldung“); Epic, Branch und Modell sind erfunden.
 */
import type { ClickdummyData } from '@clickdummy/kit'
import { entryPath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { messagesFor, type Language } from '@src/shared/i18n'
import type { PromptEpic, TemplateContext } from '@src/shared/template-variables/types'
import { defaultConfig } from '@src/shared/workflow/config'
import { defaultBoardPrompts, defaultFeaturePrompts, defaultPrompts } from '@src/shared/workflow/prompt'
import type { SessionTemplate } from '@src/shared/workflow/templates'

export interface ContextScenario {
  /** Ein Ticket ist gewählt (mit Feature und Epic). */
  ticket: boolean
  /** Die Umgebung ist ein Git-Repository. */
  git: boolean
  /** Die Umgebung ist ein Worktree. */
  worktree?: true
}

const ROOT = '/beispiel/nordlicht'
const LONG_ROOT = '/Users/lea/code/kunden/nordlicht-energie/plattform/monorepo-mit-sehr-langem-namen/apps/kundenportal'

function configOf(language: Language) {
  const config = defaultConfig(
    messagesFor(language).workflow.defaultColumns,
    defaultPrompts[language],
    defaultFeaturePrompts[language],
    defaultBoardPrompts[language]
  )
  return { ...config, epics: [{ id: 'konto', title: 'Konto und Zugang', description: 'Anmelden, Abmelden, Passwort.', features: [] }] }
}

const epicOf = (load: boolean): PromptEpic => ({
  id: 'konto',
  title: load ? 'Konto, Zugang und Rechte für Teams mit vielen Mandanten und getrennten Abrechnungen' : 'Konto und Zugang',
  description: 'Anmelden, Abmelden, Passwort.',
  features: load
    ? Array.from({ length: 12 }, (_, index) => ({
        title: `Feature ${index + 1} mit einem langen Titel`,
        path: entryPath(`.scratch/konto-feature-${index + 1}`),
        hasSpec: index % 3 !== 2
      }))
    : [
        { title: 'Anmeldung', path: entryPath('.scratch/anmeldung'), hasSpec: true },
        { title: 'Export', path: entryPath('.scratch/export'), hasSpec: false }
      ]
})

/** Der Kontext der Beispielwerte; ohne Ticket fehlen Ticket, Feature und Epic, ohne Git Branch und Basis. */
export function contextOf(scenario: ContextScenario, language: Language, load: boolean): TemplateContext {
  const root = load ? LONG_ROOT : ROOT
  const branch = load
    ? 'feature/anmeldung-passwort-vergessen-mit-zweitem-faktor-und-wiederherstellungscodes'
    : 'feature/passwort-vergessen'
  const worktreeName = 'nordlicht-passwort-vergessen'
  const context: TemplateContext = {
    language,
    config: configOf(language),
    environment: {
      name: scenario.worktree ? worktreeName : 'nordlicht',
      path: scenario.worktree ? root.replace(/[^/]+$/, worktreeName) : root
    },
    date: '2026-12-22',
    provider: 'claude',
    setup: { project: 'nordlicht', tickets: '.scratch' }
  }
  if (scenario.git && scenario.worktree) context.worktree = { name: worktreeName, branch, base: 'main' }
  else if (scenario.git) context.git = { branch, base: 'main' }
  if (!scenario.ticket) return context
  return {
    ...context,
    ticket: {
      path: '.scratch/anmeldung/issues/03-passwort-vergessen.md',
      title: load
        ? 'Passwort vergessen: Link per E-Mail, Ablauf nach 30 Minuten, Sperre nach fünf Versuchen und Hinweis an den Admin'
        : 'Passwort vergessen',
      type: 'task',
      status: 'ready-for-agent',
      stage: '',
      references: load
        ? Array.from({ length: 12 }, (_, index) => `docs/anmeldung/teil-${index + 1}.md`)
        : ['docs/aufbau.md', 'src/index.ts']
    },
    feature: { path: entryPath('.scratch/anmeldung'), hasSpec: true, title: 'Anmeldung', epic: 'konto' },
    epic: epicOf(load)
  }
}

/** Der Titel des gewählten Tickets für die Zeile über dem Katalog. */
export const ticketTitleOf = (context: TemplateContext): string | undefined => context.ticket?.title

/** Der Name der Vorlage als Datei, die der Zustand „Entwurf“ öffnet. */
export const DRAFT_TEMPLATE = { de: 'Ticket mit Branch', en: 'Ticket with branch' }

const draftTemplate = (language: Language): SessionTemplate => ({
  id: 'ticket-mit-branch',
  origin: 'repo',
  name: DRAFT_TEMPLATE[language],
  description: '',
  entries: ['ticket', 'bug-ticket'],
  defaults: [],
  prompt:
    language === 'de'
      ? 'Lies {{datei}} und arbeite auf {{branch}} (Basis {{base}}).\n{{auftrag}}\n\n{{referenzen}}Ticket: {{tiket-titel}} in {{spalte}}.\nNeue Tickets unter {{tickets}}.\n\n{{baustein:warten}}\n'
      : 'Read {{file}} and work on {{branch}} (base {{base}}).\n{{task}}\n\n{{references}}Ticket: {{tiket-title}} in {{column}}.\nNew tickets under {{tickets}}.\n\n{{baustein:warten}}\n',
  hash: 'h-ticket-mit-branch'
})

/** Eine Vorlage als Datei im Repository, dazu die Vorgaben wie in den Beispieldaten. */
export const installTemplates =
  (language: Language): ClickdummyData =>
  (sample) => {
    sample.answer(contract.workflow.templates, () => ({ repo: [draftTemplate(language)], local: [], invalid: [] }))
  }
