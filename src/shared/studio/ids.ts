/**
 * IDs der Studio-Ablage (Spike 07 §1, S7): Präfix, 10 Zeichen Zeit (ms) und 8
 * Zeichen Zufall (40 Bit), beides in Crockford-Base32 klein. Nach Zeit
 * sortierbar, kein Zähler, keine Rechner- oder Session-Angabe. Zeit und Zufall
 * kommen als Parameter; die ID entsteht einmal je Absicht (Dialog, Zeile), nicht
 * je Klick, damit ein zweiter Klick beim Anlegen `exists` bekommt.
 */

const CROCKFORD = '0123456789abcdefghjkmnpqrstvwxyz'

/** Die Präfixe: Prototyp, Rückmeldung, Auftrag, Aufnahme (lokal, design-studio/14), Designsystem, ECS-Objekt und Platzierung. */
export type StudioIdPrefix = 'pr' | 'an' | 'ho' | 'cp' | 'ds' | 'ec' | 'pl'

/** So viele Bytes Zufall braucht `studioId`. */
export const STUDIO_ID_RANDOM_BYTES = 5

function base32(value: bigint, length: number): string {
  let out = ''
  let rest = value
  for (let i = 0; i < length; i++) {
    out = CROCKFORD[Number(rest % 32n)] + out
    rest /= 32n
  }
  return out
}

/** Eine neue ID wie `pr-01m9fh5nt0garhjtdh`. `random`: mindestens 5 Bytes, nur die ersten zählen. */
export function studioId(prefix: StudioIdPrefix, ms: number, random: Uint8Array): string {
  let bits = 0n
  for (const byte of random.subarray(0, STUDIO_ID_RANDOM_BYTES)) bits = (bits << 8n) | BigInt(byte)
  return `${prefix}-${base32(BigInt(Math.max(0, Math.floor(ms))), 10)}${base32(bits, 8)}`
}

const patterns: Record<StudioIdPrefix, RegExp> = {
  pr: /^pr-[0-9a-hjkmnp-tv-z]{18}$/,
  an: /^an-[0-9a-hjkmnp-tv-z]{18}$/,
  ho: /^ho-[0-9a-hjkmnp-tv-z]{18}$/,
  cp: /^cp-[0-9a-hjkmnp-tv-z]{18}$/,
  ec: /^ec-[0-9a-hjkmnp-tv-z]{18}$/,
  pl: /^pl-[0-9a-hjkmnp-tv-z]{18}$/,
  ds: /^ds-[0-9a-hjkmnp-tv-z]{18}$/
}

/** Ist `value` eine ID dieser Art, so wie die App sie schreibt? */
export function isStudioId(prefix: StudioIdPrefix, value: unknown): value is string {
  return typeof value === 'string' && patterns[prefix].test(value)
}
