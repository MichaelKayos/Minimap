/**
 * Zustände und Randfälle des Clickdummys cli-aufrufe/30 (Block „Profile“ im Teil „Aufruf“). Ein Zustand setzt
 * Abweichungen der Profilabbildung im falschen Hauptprozess (`../aufruf/daten.ts`, echte Prüfung und Vorschau aus
 * `src/shared/cli-calls/`), wählt Anbieter und Weg, öffnet die Profile, um die es geht, und tippt, wo ein Grund erst
 * beim Speichern entsteht, wie ein Nutzer (`Profile.vue`).
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { CallValue, ProfileId } from '@src/shared/cli-calls/types'
import type { StoredPaths } from '@src/shared/cli-calls/stored'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import type { DataScenario } from '../aufruf/daten'
import { LOAD as CALL_LOAD } from '../aufruf/zustaende'

export interface Scenario {
  label: string
  /** `ollama`: der Teil des Anbieters Ollama, nur lesend (Q16). */
  provider: ProgramProvider | 'ollama'
  path: string
  data?: DataScenario
  /** Das Profil der Vorschau (Codex-RPC). */
  profile?: ProfileId
  /** Die Profile, die offen beginnen; ohne Angabe die einstellbaren. */
  open?: ProfileId[]
  /** Was der Zustand eintippt: Zusatzargumente mit „Übernehmen“, oder eine Wahl im Profil. */
  type?: { extra?: string; choose?: { profile: ProfileId; entry: string; value: string } }
  /** Die Rückfrage vor einer Lockerung ist an (sonst nur mit dem Randfall `rueckfrage`). */
  confirm?: true
}

const json = (value: unknown): CallValue => ({ value: JSON.stringify(value) })
const profiles = (path: string, values: Partial<Record<ProfileId, Record<string, CallValue>>>): StoredPaths => ({
  [path]: { profiles: values }
})

export const SCENARIOS: Record<string, Scenario> = {
  vorgabe: { label: 'Vorgabe (Claude Code, Chat)', provider: 'claude', path: 'claude.chat' },
  geaendert: {
    label: 'Geändert ohne Lockerung (Arbeitsordner: nur Edit)',
    provider: 'claude',
    path: 'claude.chat',
    open: ['workspace'],
    data: { stored: profiles('claude.chat', { workspace: { tools: { value: 'Read,Glob,Grep,AskUserQuestion,Edit' } } }) }
  },
  lockert: {
    label: 'Lockerung: Modus, Werkzeuge, Rückfragen (Folge als Zeile)',
    provider: 'claude',
    path: 'claude.chat',
    open: ['approval', 'workspace'],
    data: {
      stored: profiles('claude.chat', {
        approval: { 'permissions-ask': json([]), 'disallowed-tools': 'absent' },
        workspace: { 'permission-mode': { value: 'bypassPermissions' }, 'permissions-deny': json([]) }
      })
    }
  },
  'full-geaendert': {
    label: '„Ohne Rückfragen“ geändert: Warnung bleibt',
    provider: 'claude',
    path: 'claude.chat',
    open: ['full'],
    data: { stored: profiles('claude.chat', { full: { 'permission-mode': { value: 'acceptEdits' } } }) }
  },
  'nur-lesen': {
    label: '„Nur lesen“ aufgeklappt (fest)',
    provider: 'claude',
    path: 'claude.chat',
    open: ['read-only']
  },
  rueckfrage: {
    label: 'Rückfrage vor Lockerung (Randfall, offene Frage 1)',
    provider: 'claude',
    path: 'claude.chat',
    open: ['workspace'],
    confirm: true,
    type: { choose: { profile: 'workspace', entry: 'permission-mode', value: 'bypassPermissions' } }
  },
  'agenten-turn': {
    label: 'Agenten-Turn: ohne „Mit Freigabe“, Nutzerregeln',
    provider: 'claude',
    path: 'claude.turn',
    open: ['workspace', 'full']
  },
  hintergrund: {
    label: 'Hintergrund-Session (claude.background): Modus fest (Q28)',
    provider: 'claude',
    path: 'claude.background',
    open: ['read-only', 'approval', 'workspace', 'full']
  },
  'flag-locked': {
    label: 'Hintergrund-Session: --permission-mode als Zusatzargument (flag-locked)',
    provider: 'claude',
    path: 'claude.background',
    type: { extra: '--permission-mode auto' }
  },
  terminal: {
    label: 'Terminal (claude.terminal): dieselbe Abbildung, einstellbar',
    provider: 'claude',
    path: 'claude.terminal',
    open: ['workspace', 'full'],
    data: { stored: profiles('claude.terminal', { workspace: { 'permission-mode': { value: 'auto' } } }) }
  },
  'agy-terminal': {
    label: 'Antigravity, Terminal (agy -i): Modi je Profil',
    provider: 'antigravity',
    path: 'antigravity.terminal'
  },
  'codex-rpc': {
    label: 'Codex-Chat: RPC je Profil, fest (Q7, Q31)',
    provider: 'codex',
    path: 'codex.chat',
    profile: 'full',
    open: ['workspace', 'full']
  },
  ollama: {
    label: 'Ollama: Werkzeugangebot, nur lesend',
    provider: 'ollama',
    path: 'ollama',
    open: ['read-only', 'approval']
  }
}

export const states: Record<string, string> = Object.fromEntries(
  Object.entries(SCENARIOS).map(([name, scenario]) => [name, scenario.label])
)

const longRules = json({
  allow: ['Bash(npm run check:fast)', 'Bash(npm run format)', 'Bash(node tests/e2e/run.mjs --affected)', 'Edit', 'Write'],
  deny: ['Bash(git push:*)', 'Bash(rm -rf:*)', 'Read(./.env)', 'Read(./secrets/**)']
})

/** Lastdaten: die Lastdaten des Aufrufs, dazu Abweichungen in drei Profilen mit langen Listen und JSON. */
export const LOAD: DataScenario = {
  stored: {
    ...CALL_LOAD.stored,
    'claude.chat': {
      ...CALL_LOAD.stored?.['claude.chat'],
      profiles: {
        approval: {
          tools: { value: 'Read,Glob,Grep,AskUserQuestion,Edit,Write,NotebookEdit,WebFetch,WebSearch,TodoWrite' },
          'permissions-ask': json(['Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch'])
        },
        workspace: {
          'permission-mode': { value: 'auto' },
          'permissions-allow': json(['Edit', 'Write', 'NotebookEdit', 'Bash(npm run check:fast)', 'Bash(npm run format)'])
        },
        full: { 'permissions-deny': json(['Bash(git push:*)', 'Bash(rm -rf:*)', 'Read(./.env)']) }
      }
    },
    'claude.turn': { profiles: { full: { permissions: longRules } } }
  }
}

export const edgeCases: Record<string, EdgeCase> = {
  rueckfrage: { label: 'Rückfrage vor jeder Lockerung (offene Frage 1)' }
}

export const hint =
  'Zustände wählen Anbieter, Weg und offene Profile. Ändern, Entfernen und Zurücksetzen (je Wert, je Profil, ' +
  '„Profile zurücksetzen“) gehen durch die echte Prüfung (src/shared/cli-calls/profile-*.ts); Zustand, Folge und ' +
  'Warnung kommen aus der Vorschau, Schreibzugriffe stehen im Protokoll. Randfall „Rückfrage“: eine Lockerung fragt ' +
  'an Ort und Stelle nach. Lastdaten: lange Listen und JSON in drei Profilen.'
