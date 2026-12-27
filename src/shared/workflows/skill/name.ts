import { textDigest } from '../../util/text-digest'

/** Name eines Skills nach Agent Skills: `a-z0-9-`, 1 bis 64 Zeichen, kein `-` am Rand oder doppelt. */
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_LENGTH = 64

export function isSkillName(text: string): boolean {
  return text.length <= MAX_LENGTH && SKILL_NAME.test(text)
}

const umlauts: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }

/**
 * Kleinbuchstaben, Ziffern und einzelne `-`. Umlaute werden umschrieben (ä → ae), andere Zeichen
 * verlieren ihre Akzente (é → e), alles Übrige trennt Wörter. Ergibt der Text nichts, ist das
 * Ergebnis leer.
 */
export function slug(text: string, length = MAX_LENGTH): string {
  const words = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[äöüß]/g, (char) => umlauts[char] ?? char)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return words.slice(0, length).replace(/-+$/, '')
}

/**
 * Der Name eines Workflow-Skills (S5). Aus dem Workflow-Namen; gibt er nichts her (nur Sonderzeichen),
 * aus der ID; gibt auch sie nichts her, `workflow-` mit acht Hexziffern der ID. Gleiche Eingabe,
 * gleicher Name. Einen gemerkten Namen für dieselbe ID wählt der Aufrufer vorher.
 */
export function skillName(workflowName: string, workflowId: string): string {
  return slug(workflowName) || slug(workflowId) || 'workflow-' + textDigest(workflowId).slice(0, 8)
}

/** Acht Hexziffern der ID; mit `-` davor bleibt ein abgeleiteter Name darunter höchstens 64 Zeichen lang. */
const SUFFIX_LENGTH = 9

/**
 * Der Name eines Workflow-Skills, wenn der abgeleitete schon einem anderen Workflow gehört (S5): der
 * abgeleitete, gekürzt, mit `-` und acht Hexziffern der ID. Fest für die ID, wie der abgeleitete.
 */
export function alternateSkillName(derived: string, workflowId: string): string {
  const base = derived.slice(0, MAX_LENGTH - SUFFIX_LENGTH).replace(/-+$/, '')
  return base + '-' + textDigest(workflowId).slice(0, 8)
}
