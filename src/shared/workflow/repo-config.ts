/**
 * Die Workflow-Konfiguration im Repository (workflow-board/41), ohne
 * Dateisystem: aus dem Text von `.minimap/workflow.json` die Konfiguration
 * oder das Problem, und aus der Konfiguration der Text. Lesen und Schreiben
 * der Datei liegen in `src/main/workflow/repo-config.ts`.
 */
import { stripBom } from '../text-shape'
import { normalizeConfig, withUnknownKeys } from './config'
import { REPO_CONFIG_VERSION, triageStatuses, type WorkflowConfig } from './model'

/** Was der Text der Datei ergibt: eine Konfiguration oder warum sie nicht taugt. */
type RepoConfigParse = { kind: 'ok'; config: WorkflowConfig } | { kind: 'problem'; problem: 'invalid' | 'version' }

/** Liest den Text von `.minimap/workflow.json` mit denselben Prüfungen wie die lokale Konfiguration (`normalizeConfig`). */
export function parseRepoConfig(text: string, defaults: WorkflowConfig): RepoConfigParse {
  let value: unknown
  try {
    // Ein Editor speichert mit BOM; JSON.parse verlangt den Text ohne.
    value = JSON.parse(stripBom(text))
  } catch {
    return { kind: 'problem', problem: 'invalid' }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { kind: 'problem', problem: 'invalid' }
  const version = (value as { version?: unknown }).version
  // Ohne `version` gilt die erste Fassung: So taugt auch eine von Hand geschriebene Datei.
  if (version !== undefined && version !== REPO_CONFIG_VERSION) return { kind: 'problem', problem: 'version' }
  return { kind: 'ok', config: normalizeConfig(value, defaults) }
}

/**
 * Der Text der Datei: JSON mit zwei Leerzeichen, Schlüssel immer in derselben
 * Folge, damit Änderungen im Diff klein bleiben, und mit Zeilenende am Schluss.
 * `withPrompts: false` lässt `prompt`, `featurePrompt` und `boardPrompt` weg:
 * Sobald eine Datei-Vorlage einen Einstieg der übernehmenden Vorgaben anbietet, sind sie keine Quelle mehr (`adoptsConfigPrompts`).
 * `epics` steht nur drin, wenn es Epics gibt, ebenso die Prioritätslisten
 * `features` und `looseFeatures` (workflow-board/60). `previous`: der bisherige Text
 * der Datei; Schlüssel daraus, die die App nicht kennt, bleiben (`withUnknownKeys`).
 */
export function repoConfigText(config: WorkflowConfig, withPrompts = true, previous?: string): string {
  return configText(config, withPrompts, parsedJson(previous))
}

/** Wie `repoConfigText`, mit dem bisherigen Stand schon als Wert (Datei oder lokaler Eintrag). */
export function configText(config: WorkflowConfig, withPrompts: boolean, previous: unknown): string {
  const ordered = {
    version: REPO_CONFIG_VERSION,
    root: config.root,
    columns: config.columns.map(({ id, title, color }) => ({ id, title, color })),
    mapping: Object.fromEntries(triageStatuses.map((status) => [status, config.mapping[status]])),
    fallback: config.fallback,
    sessionTarget: config.sessionTarget,
    ticketSession: config.ticketSession,
    featureSession: config.featureSession,
    // Nur, was vom Werk abweicht: Eine Datei ohne Worktrees bleibt, wie sie war.
    ...(config.worktreeDefault ? { worktreeDefault: true } : {}),
    ...(config.worktreeLocation ? { worktreeLocation: config.worktreeLocation } : {}),
    ...(config.epics.length
      ? {
          epics: config.epics.map(({ id, title, description, features }) => ({
            id,
            title,
            ...(description ? { description } : {}),
            ...(features.length ? { features } : {})
          }))
        }
      : {}),
    ...(config.looseFeatures.length ? { looseFeatures: config.looseFeatures } : {}),
    ...(withPrompts
      ? { prompt: config.prompt, featurePrompt: config.featurePrompt, boardPrompt: config.boardPrompt }
      : {})
  }
  return `${JSON.stringify(withUnknownKeys(ordered, previous), null, 2)}\n`
}

/** Der bisherige Inhalt der Datei, `undefined` ohne sie oder bei kaputtem JSON. */
export function parsedJson(text: string | undefined): unknown {
  if (text === undefined) return undefined
  try {
    return JSON.parse(stripBom(text)) as unknown
  } catch {
    return undefined
  }
}
