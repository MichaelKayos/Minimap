/**
 * Ziele eines vermittelten Netzaufrufs (agent-driven-interactions/35, sicherheit.md „Netzwerkvermittlung … Ziele,
 * Weiterleitungen, lokale Adressen … begrenzen“) als reine Entscheidungen: nur `https`, keine Zugangsdaten in der
 * Adresse, kein lokaler Name und keine lokale, private, reservierte oder Multicast-Adresse. Dieselbe Prüfung gilt für
 * jede Adresse, zu der der Name aufgelöst wird; so führt auch ein öffentlicher Name, der auf `127.0.0.1` zeigt, nicht
 * in das lokale Netz. Was sich nicht lesen lässt, gilt als lokal (geschlossen bei Zweifel).
 */

/** Warum ein Ziel nicht geht: keine gültige `https`-Adresse ohne Zugangsdaten, oder ein lokales Ziel. */
type TargetProblem = 'invalid' | 'local'

/** Namen, die nie ins offene Netz zeigen. Ein Name ohne Punkt (`intranet`) zählt ebenso dazu. */
const LOCAL_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa', '.lan', '.intranet']

function parsed(url: string): URL | undefined {
  try {
    return new URL(url)
  } catch {
    return undefined
  }
}

/** Ein IPv4-Text in Punktschreibweise als vier Zahlen; sonst `undefined`. */
function ipv4Of(text: string): number[] | undefined {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(text)) return undefined
  const parts = text.split('.').map(Number)
  return parts.every((part) => part <= 255) ? parts : undefined
}

/** Bereiche über `a.b.c`: erstes Byte, kleinstes und größtes zweites Byte, wenn angegeben das dritte Byte. */
const LOCAL_IPV4_RANGES: readonly (readonly [number, number, number, number?])[] = [
  [100, 64, 127],
  [169, 254, 254],
  [172, 16, 31],
  [192, 168, 168],
  [192, 0, 0, 0],
  [192, 0, 0, 2],
  [192, 88, 88, 99],
  [198, 18, 19],
  [198, 51, 51, 100],
  [203, 0, 0, 113]
]

function inIpv4Range(
  [first, low, high, third]: readonly [number, number, number, number?],
  a: number,
  b: number,
  c: number
): boolean {
  return a === first && b >= low && b <= high && (third === undefined || c === third)
}

/** Lokal, privat, geteilt, reserviert, Dokumentation, Benchmark, Multicast oder Broadcast (RFC 6890). */
function isLocalIpv4([a = 0, b = 0, c = 0]: readonly number[]): boolean {
  if (a === 0 || a === 10 || a === 127 || a >= 224) return true
  return LOCAL_IPV4_RANGES.some((range) => inIpv4Range(range, a, b, c))
}

/** Ein IPv6-Text als acht 16-Bit-Gruppen, auch mit `::` und eingebettetem IPv4; mit Zonen-ID `undefined`. */
function ipv6Of(text: string): number[] | undefined {
  let source = text.toLowerCase()
  if (source.includes('%')) return undefined
  const embedded = /(\d+\.\d+\.\d+\.\d+)$/.exec(source)?.[1]
  if (embedded) {
    const [a = 0, b = 0, c = 0, d = 0] = ipv4Of(embedded) ?? []
    if (!ipv4Of(embedded)) return undefined
    source = `${source.slice(0, -embedded.length)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
  }
  const halves = source.split('::')
  if (halves.length > 2) return undefined
  const split = (half: string | undefined) => (half ? half.split(':') : [])
  const head = split(halves[0])
  const tail = split(halves[1])
  const fill = 8 - head.length - tail.length
  if (halves.length === 1 ? head.length !== 8 : fill < 1) return undefined
  const groups = [...head, ...Array.from({ length: halves.length === 1 ? 0 : fill }, () => '0'), ...tail]
  if (!groups.every((group) => /^[0-9a-f]{1,4}$/.test(group))) return undefined
  return groups.map((group) => Number.parseInt(group, 16))
}

/** Die IPv4-Adresse aus zwei Gruppen. */
const v4Of = (high = 0, low = 0): number[] => [high >> 8, high & 0xff, low >> 8, low & 0xff]

function isLocalIpv6(groups: readonly number[]): boolean {
  const [g0 = 0, g1 = 0, g2 = 0, , , g5 = 0, g6 = 0, g7 = 0] = groups
  const zeroUntil = (end: number) => groups.slice(0, end).every((group) => group === 0)
  // `::`, `::1`, eingebettetes IPv4 (kompatibel und gemappt) und NAT64 prüfen die IPv4-Adresse darin.
  if (zeroUntil(6)) return g6 === 0 && g7 <= 1 ? true : isLocalIpv4(v4Of(g6, g7))
  if (zeroUntil(5) && g5 === 0xffff) return isLocalIpv4(v4Of(g6, g7))
  if (g0 === 0x64 && g1 === 0xff9b && groups.slice(2, 6).every((group) => group === 0)) return isLocalIpv4(v4Of(g6, g7))
  // 6to4 trägt die IPv4-Adresse in den Gruppen 1 und 2.
  if (g0 === 0x2002) return isLocalIpv4(v4Of(g1, g2))
  // Eindeutig lokal (fc00::/7), Link- und Site-lokal, Multicast, Teredo, Dokumentation, Verwerfen (100::/64).
  if ((g0 & 0xfe00) === 0xfc00 || (g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0 || g0 >> 8 === 0xff) return true
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0xdb8)) return true
  return g0 === 0x100 && g1 === 0 && g2 === 0
}

/** Ob eine aufgelöste Adresse (ohne Klammern) lokal ist; Unlesbares zählt als lokal. */
export function isLocalAddress(address: string): boolean {
  const v4 = ipv4Of(address)
  if (v4) return isLocalIpv4(v4)
  const v6 = ipv6Of(address)
  return v6 ? isLocalIpv6(v6) : true
}

/** Die Adresse im Namen eines Ziels (`[::1]` ohne Klammern), wenn der Name eine ist. */
export function literalAddressOf(hostname: string): string | undefined {
  const bare = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname
  return ipv4Of(bare) || ipv6Of(bare) ? bare : undefined
}

function isLocalName(hostname: string): boolean {
  const name = hostname.toLowerCase().replace(/\.$/, '')
  if (name === 'localhost' || !name.includes('.')) return true
  return LOCAL_SUFFIXES.some((suffix) => name.endsWith(suffix))
}

/** Warum ein Ziel nicht geht, oder `undefined`, wenn der Host es vermitteln darf (Name noch unaufgelöst). */
export function targetProblem(url: string): TargetProblem | undefined {
  const target = parsed(url)
  if (!target || target.protocol !== 'https:' || target.username !== '' || target.password !== '') return 'invalid'
  if (target.hostname === '') return 'invalid'
  const literal = literalAddressOf(target.hostname)
  if (literal) return isLocalAddress(literal) ? 'local' : undefined
  return isLocalName(target.hostname) ? 'local' : undefined
}

/** Ob zwei Adressen dieselbe Herkunft haben (Schema, Name, Port). */
export function sameOrigin(first: string, second: string): boolean {
  const a = parsed(first)
  const b = parsed(second)
  return !!a && !!b && a.origin === b.origin
}
