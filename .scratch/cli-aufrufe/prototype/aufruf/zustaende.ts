/**
 * Zustände und Randfälle des Clickdummys cli-aufrufe/09. Ein Zustand setzt Abweichungen und Programme im falschen
 * Hauptprozess (`daten.ts`), wählt Anbieter und Weg und tippt, wo ein Grund nur beim Speichern entsteht (`flag-locked`,
 * `value-invalid`), die Eingabe wie ein Nutzer und drückt „Übernehmen“ (`Aufruf.vue`).
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { ProfileId } from '@src/shared/cli-calls/types'
import type { ProgramProvider } from '@src/shared/cli-calls/providers'
import type { DataScenario } from './daten'

export interface Scenario {
  label: string
  provider: ProgramProvider
  path: string
  data?: DataScenario
  /** Das Profil der Vorschau (Codex-RPC). */
  profile?: ProfileId
  /** Was der Zustand eintippt und übernimmt. */
  type?: { extra?: string; variable?: { name: string; value: string } }
  /** Klappt die festen Werte auf. */
  openFixed?: true
}

const HOOKS_OFF = { 'disable-all-hooks': { value: 'false' } }

export const SCENARIOS: Record<string, Scenario> = {
  vorgabe: { label: 'Vorgabe (Claude Code, Chat)', provider: 'claude', path: 'claude.chat' },
  geaendert: {
    label: 'Geändert: abgesicherter Modus an, Hooks an',
    provider: 'claude',
    path: 'claude.chat',
    data: { stored: { 'claude.chat': { entries: { 'safe-mode': 'present', ...HOOKS_OFF } } } }
  },
  entfernt: {
    label: 'Entfernt: --setting-sources und --strict-mcp-config',
    provider: 'claude',
    path: 'claude.chat',
    data: { stored: { 'claude.chat': { entries: { 'setting-sources': 'absent', 'strict-mcp-config': 'absent' } } } }
  },
  fest: { label: 'Feste Werte aufgeklappt', provider: 'claude', path: 'claude.chat', openFixed: true },
  'agenten-turn': { label: 'Weg „Agenten-Turn“ (claude.turn)', provider: 'claude', path: 'claude.turn' },
  'programm-gewaehlt': {
    label: 'Programm gewählt',
    provider: 'claude',
    path: 'claude.chat',
    data: { programs: { claude: { chosen: '/usr/local/bin/claude', file: '/usr/local/bin/claude' } } }
  },
  'programm-fehlt': {
    label: 'Programm fehlt (Codex)',
    provider: 'codex',
    path: 'codex.chat',
    data: { programs: { codex: { state: 'program-missing' } } }
  },
  'programm-unpassend': {
    label: 'Programm unpassend (Antigravity, gewählt)',
    provider: 'antigravity',
    path: 'antigravity.turn',
    data: { programs: { antigravity: { state: 'program-incompatible', chosen: '/usr/local/bin/agy-0.9' } } }
  },
  'flag-locked': {
    label: 'Zusatzargument trifft festes Flag (flag-locked)',
    provider: 'claude',
    path: 'claude.chat',
    type: { extra: '--add-dir ../docs --permission-prompt-tool none' }
  },
  'flag-unknown': {
    label: 'Zusatzargument fehlt in --help (flag-unknown)',
    provider: 'claude',
    path: 'claude.chat',
    data: { stored: { 'claude.chat': { extra: ['--add-dir', '../docs', '--fast-start'] } } }
  },
  'nicht-pruefbar': {
    label: 'Ohne lesbare Hilfe: nicht prüfbar (Antigravity)',
    provider: 'antigravity',
    path: 'antigravity.turn',
    data: {
      stored: { 'antigravity.turn': { extra: ['--sandbox'] } },
      programs: { antigravity: { unreadableHelp: true } }
    }
  },
  'value-invalid': {
    label: 'Zusatzvariable mit ungültigem Namen (value-invalid)',
    provider: 'claude',
    path: 'claude.turn',
    type: { variable: { name: 'HTTPS-PROXY', value: 'http://127.0.0.1:3128' } }
  },
  'variable-gesperrt': {
    label: 'Zusatzvariable trifft Minimaps Variable (flag-locked)',
    provider: 'claude',
    path: 'claude.turn',
    type: { variable: { name: 'MINIMAP_AGENT_TOKEN', value: 'eigenes' } }
  },
  variable: {
    label: 'Zusatzvariable normal',
    provider: 'claude',
    path: 'claude.turn',
    data: { stored: { 'claude.turn': { env: [{ name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' }] } } }
  },
  'variable-geheim': {
    label: 'Zusatzvariable geheim, feste Variablen gekürzt',
    provider: 'claude',
    path: 'claude.turn',
    data: {
      stored: {
        'claude.turn': {
          env: [
            { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' },
            { name: 'ANTHROPIC_CUSTOM_HEADERS', value: 'x-team-key: tk_9f3a2c71e0b84d56', secret: true }
          ]
        }
      }
    }
  },
  'codex-rpc': {
    label: 'Codex-Chat: RPC-Werte je Profil (workspace)',
    provider: 'codex',
    path: 'codex.chat',
    profile: 'workspace',
    data: { stored: { 'codex.chat': { entries: { 'config.windows.sandbox': 'absent' } } } }
  }
}

export const states: Record<string, string> = Object.fromEntries(
  Object.entries(SCENARIOS).map(([name, scenario]) => [name, scenario.label])
)

/** Lastdaten: ein langer Aufruf mit vielen Zusatzargumenten und zwölf Zusatzvariablen im Chat von Claude Code. */
export const LOAD: DataScenario = {
  stored: {
    'claude.chat': {
      entries: { 'safe-mode': 'present', ...HOOKS_OFF },
      extra: [
        '--add-dir',
        '/Users/lea/code/nordlicht/../geteilte-bibliotheken/design-system/packages/tokens',
        '--append-system-prompt',
        'Antworte knapp und nenne immer die Datei, die du änderst.',
        '--fallback-model',
        'sonnet',
        '--max-turns',
        '40'
      ],
      env: Array.from({ length: 12 }, (_, index) => ({
        name: `NORDLICHT_VARIABLE_MIT_LANGEM_NAMEN_${String(index + 1).padStart(2, '0')}`,
        value: index % 4 === 3 ? 'geheimer-wert-mit-vielen-zeichen-' + index : `wert-${index + 1}`,
        ...(index % 4 === 3 && { secret: true as const })
      }))
    }
  }
}

export const edgeCases: Record<string, EdgeCase> = {}

export const hint =
  'Zustände wählen Anbieter und Weg. Werte ändern, entfernen und zurücksetzen gehen durch die echte Zusammensetzung ' +
  '(src/shared/cli-calls/); die Vorschau folgt sofort, Schreibzugriffe stehen im Protokoll. Gründe beim Speichern ' +
  'entstehen echt (`flag-locked` mit `--permission-prompt-tool`, `value-invalid` mit `HTTPS-PROXY`). Programm und ' +
  '`--help` sind erfunden (Vertrag fehlt noch). Lastdaten: langer Aufruf mit zwölf Variablen.'
