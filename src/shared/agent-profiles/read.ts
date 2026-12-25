/**
 * Liest Markdown mit YAML-Frontmatter sicher (ohne Aliase, als Schlüssel höchstens flache Sammlungen, Schlüssel
 * einmalig, höchstens 64 KiB; `readYamlHead`) und daraus ein Agentenprofil (erweiterungen/08: zum Kern). Die Inbox liest
 * ihre Gespräche und Nachrichten mit demselben Kopf. Rein und ohne Node, weil das Projekt-Kit dieselben Funktionen
 * bündelt (geteilte-domaene/13).
 */
import * as v from 'valibot'
import { renamedCapability } from '../agent-provider'
import { splitHead } from '../frontmatter'
import { isRecord } from '../util/as-object'
import { compareText } from '../util/compare'
import { readYamlHead } from '../yaml-head'
import { agentProfileSchema, profileDocumentSchema, profileIdSchema, type AgentProfile } from './model'

/** Warum ein Dokument nicht gelesen wurde. */
type FrontmatterProblem = {
  reason: 'too-large' | 'invalid-frontmatter' | 'unsupported-version' | 'invalid-fields'
}
/** Warum eine Datei kein Profil ist; `id-mismatch`: Ihr Name ist keine gültige ID oder nicht die im Kopf. */
type ProfileProblem = FrontmatterProblem | { reason: 'id-mismatch' }
type FrontmatterDocument = { data: Record<string, unknown>; body: string }

/** `check` prüft die Felder des Kopfs, etwa Version und Schema; ein Grund lehnt das Dokument ab. */
export function readFrontmatter<P extends { reason: string }>(
  source: string,
  check: (data: Record<string, unknown>) => P | undefined
): FrontmatterDocument | P | FrontmatterProblem {
  if (new TextEncoder().encode(source).length > 65536) return { reason: 'too-large' }
  const head = splitHead(source)
  if (!head) return { reason: 'invalid-frontmatter' }
  const data = readYamlHead(head.yaml)?.data
  if (!isRecord(data)) return { reason: 'invalid-frontmatter' }
  const problem = check(data)
  if (problem) return problem
  return { data, body: head.body.trimEnd() }
}

function profileVersion(data: Record<string, unknown>): FrontmatterProblem | undefined {
  const version = data['schema_version']
  if (version === 1) return data['provider'] === 'mailbox' ? { reason: 'invalid-fields' } : undefined
  if (version !== 2) return { reason: 'unsupported-version' }
  if (!v.is(profileDocumentSchema, data)) return { reason: 'invalid-fields' }
}

/** Der Kopf eines Profils in Version 1 oder 2. */
export function readProfileDocument(source: string): FrontmatterDocument | FrontmatterProblem {
  return readFrontmatter(source, profileVersion)
}

export function readProfile(source: string): AgentProfile | FrontmatterProblem {
  const head = readProfileDocument(source)
  if ('reason' in head) return head
  const data = head.data
  const parsed = v.safeParse(agentProfileSchema, {
    ...data,
    capabilities: data['schema_version'] === 2 ? data['capabilities'] : undefined,
    activation: data['provider'] === 'mailbox' || data['activation'] === 'mailbox' ? 'disabled' : data['activation'],
    allowedTargets: data['allowed_targets'],
    capabilityProfile: renamedCapability(data['capability_profile']),
    maxConcurrentRuns: data['max_concurrent_runs'],
    schemaVersion: data['schema_version'] === 2 ? 2 : undefined,
    body: head.body
  })
  return parsed.success ? parsed.output : { reason: 'invalid-fields' }
}

/** Die ID, für die eine Datei aus `.minimap/agents` steht: ihr Name ohne `.md`, wenn er eine gültige ID ist. */
export function profileIdOf(fileName: string): string | undefined {
  if (!fileName.endsWith('.md')) return undefined
  const id = fileName.slice(0, -'.md'.length)
  return v.is(profileIdSchema, id) ? id : undefined
}

/** Das Profil im Text der Datei `fileName`; es gilt nur unter der ID, die der Dateiname nennt. */
export function readProfileFile(fileName: string, source: string): AgentProfile | ProfileProblem {
  const profile = readProfile(source)
  return 'reason' in profile || profile.id === profileIdOf(fileName) ? profile : { reason: 'id-mismatch' }
}

/**
 * Alle Profile eines Ordners aus den Namen seiner Dateien, nach Namen sortiert und überall in derselben Reihenfolge.
 * Wie in der Inbox zählt jede sichtbare `.md`-Datei. `textOf` liest eine davon oder nennt einen eigenen Grund; eine
 * Datei, deren Name keine ID ist, wird nicht geöffnet.
 */
export function listProfiles<P extends { reason: string }>(
  fileNames: readonly string[],
  textOf: (fileName: string) => { text: string } | P
): ({ file: string } & ({ profile: AgentProfile } | ProfileProblem | P))[] {
  return fileNames
    .filter((file) => file.endsWith('.md') && !file.startsWith('.'))
    .sort(compareText)
    .map((file) => {
      if (!profileIdOf(file)) return { file, reason: 'id-mismatch' }
      const read = textOf(file)
      if ('reason' in read) return { file, ...read }
      const profile = readProfileFile(file, read.text)
      return 'reason' in profile ? { file, ...profile } : { file, profile }
    })
}
