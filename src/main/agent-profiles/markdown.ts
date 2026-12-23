/**
 * Liest Markdown mit YAML-Frontmatter sicher (ohne Aliase, Schlüssel einmalig, höchstens 64 KiB) und daraus ein
 * Agentenprofil (erweiterungen/08: zum Kern). Die Inbox liest ihre Gespräche und Nachrichten mit demselben Kopf.
 */
import * as v from 'valibot'
import { parseDocument, visit } from 'yaml'
import { renamedCapability } from '../../shared/agent-provider'
import { agentProfileSchema, profileDocumentSchema } from '../../shared/agent-profiles/model'
import { splitHead } from '../../shared/frontmatter'
import { isRecord } from '../../shared/util/as-object'

/** Warum ein Dokument nicht gelesen wurde. */
type FrontmatterProblem = {
  reason: 'too-large' | 'invalid-frontmatter' | 'unsupported-version' | 'invalid-fields'
}
type FrontmatterDocument = { data: Record<string, unknown>; body: string }

/** `check` prüft die Felder des Kopfs, etwa Version und Schema; ein Grund lehnt das Dokument ab. */
export function readFrontmatter<P extends { reason: string }>(
  source: string,
  check: (data: Record<string, unknown>) => P | undefined
): FrontmatterDocument | P | FrontmatterProblem {
  if (Buffer.byteLength(source, 'utf8') > 65536) return { reason: 'too-large' }
  const head = splitHead(source)
  if (!head) return { reason: 'invalid-frontmatter' }
  try {
    const document = parseDocument(head.yaml, { schema: 'core', uniqueKeys: true })
    if (document.errors.length || document.warnings.length) return { reason: 'invalid-frontmatter' }
    let alias = false
    visit(document, {
      Alias() {
        alias = true
      }
    })
    if (alias) return { reason: 'invalid-frontmatter' }
    const data: unknown = document.toJS({ maxAliasCount: 0 })
    if (!isRecord(data)) return { reason: 'invalid-frontmatter' }
    const problem = check(data)
    if (problem) return problem
    return { data, body: head.body.trimEnd() }
  } catch {
    return { reason: 'invalid-frontmatter' }
  }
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

export function readProfile(source: string): v.InferOutput<typeof agentProfileSchema> | FrontmatterProblem {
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
