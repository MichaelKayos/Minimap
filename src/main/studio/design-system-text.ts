/**
 * Liest den Text einer `DESIGN.md` (design-systems/03, D20): Konfliktmarken,
 * Frontmatter und YAML hier, die Prüfung der Tokens in
 * `shared/studio/design-system.ts`. Rein, ohne Dateizugriff; das YAML liest
 * nur Kern-Typen und keine Anker, wie bei den Rückmeldungen. Dazu das
 * Umbenennen beim Importieren und Duplizieren (design-systems/06): nur `name`
 * im Frontmatter, Kommentare und andere Schlüssel bleiben.
 */
import { isMap, isScalar, stringify, type Document } from 'yaml'
import type { Refused } from '../../shared/file-problem'
import { splitHead } from '../../shared/frontmatter'
import {
  designNameOf,
  designTokensOf,
  guidanceSource,
  type DesignReason,
  type DesignTokens
} from '../../shared/studio/design-system'
import { hasConflictMarkers } from '../../shared/studio/prototype-file'
import { readYamlHead } from '../../shared/yaml-head'

/**
 * So groß darf eine `DESIGN.md` werden. Der Kopf hat keine eigene Grenze: Importieren und Duplizieren schreiben jede
 * Datei bis hierhin.
 */
export const MAX_DESIGN_BYTES = 512_000

interface DesignRead {
  tokens: DesignTokens
  /** Was der `guidance_hash` abdeckt (`guidanceSource`). */
  guidance: string
}

/** Ungültig, mit dem Namen, wenn wenigstens er sich liest (die Liste zeigt ihn mit „Tokens ungültig“). */
type DesignRefused = Refused<DesignReason> & { name?: string }

/** Der Kopf für das Lesen und das Umbenennen: Was das eine ablehnt, nimmt auch das andere nicht. */
const readDesignHead = (yaml: string): ReturnType<typeof readYamlHead> =>
  readYamlHead(yaml, { ignore: 'warnings', maxLength: MAX_DESIGN_BYTES })

/** Die Tokens und der Leitlinienteil, oder warum nicht. */
export function readDesignText(text: string): DesignRead | DesignRefused {
  if (hasConflictMarkers(text)) return { reason: 'conflicted' }
  const head = splitHead(text)
  if (!head) return { reason: 'invalid-format' }
  const yaml = readDesignHead(head.yaml)
  if (!yaml) return { reason: 'invalid-format' }
  const { data } = yaml
  const read = designTokensOf(data)
  if ('reason' in read) {
    const name = designNameOf(data)
    return name === undefined ? read : { ...read, name }
  }
  return { tokens: read.tokens, guidance: guidanceSource(head.body, read.tokens.components) }
}

/** Der Name als YAML-Wert in einer Zeile: schlicht, wo es geht, sonst in Anführungszeichen. */
function scalarText(name: string): string {
  const plain = stringify(name, { lineWidth: 0 }).trimEnd()
  return plain.includes('\n') ? JSON.stringify(name) : plain
}

/**
 * Der Text mit `name` im Frontmatter (design-systems/06, D8, D29). Steht dort
 * schon ein Name als einfacher Wert, ändert sich nur dieser Wert, Zeichen für
 * Zeichen bleibt der Rest; sonst setzt das Dokument-API von `yaml` den
 * Schlüssel, Kommentare und andere Schlüssel bleiben. Ohne lesbares
 * Frontmatter oder mit Konfliktmarken: der Grund, nichts geändert.
 */
export function renameDesignText(
  text: string,
  name: string
): { text: string } | Refused<'conflicted' | 'invalid-format'> {
  if (hasConflictMarkers(text)) return { reason: 'conflicted' }
  const head = splitHead(text)
  if (!head || head.yaml.trim() === '') return { reason: 'invalid-format' }
  const doc = readDesignHead(head.yaml)?.document
  if (!doc || !isMap(doc.contents)) return { reason: 'invalid-format' }
  // Der Kopf beginnt nach der ersten Zeile `---`.
  const start = text.indexOf('\n') + 1
  const node = doc.get('name', true)
  const yaml =
    isScalar(node) && node.range
      ? head.yaml.slice(0, node.range[0]) + scalarText(name) + head.yaml.slice(node.range[1])
      : renamedDocument(doc, name, head.yaml)
  if (yaml === undefined) return { reason: 'invalid-format' }
  return { text: text.slice(0, start) + yaml + text.slice(start + head.yaml.length) }
}

/**
 * Setzt `name` über das Dokument; die Zeilenenden folgen der Datei. `undefined`, wenn der Kopf zum Schreiben zu tief
 * verschachtelt ist: Das braucht je Ebene mehr vom Aufrufstapel als das Lesen.
 */
function renamedDocument(doc: Document, name: string, before: string): string | undefined {
  doc.set('name', name)
  try {
    const out = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/u, '')
    return before.includes('\r\n') ? out.replace(/\n/gu, '\r\n') : out
  } catch {
    return undefined
  }
}
