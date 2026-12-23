/** FNV-1a über UTF-16-Einheiten, zweimal mit verschiedenem Startwert: kein Schutz, nur Gleichheit. */
function fnv(text: string, seed: number): string {
  let hash = seed
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

/** Zweimal FNV über einen Text, 16 Hexziffern; gleich in Oberfläche und Hauptprozess. */
export function textDigest(text: string): string {
  return fnv(text, 0x811c9dc5) + fnv(text, 0x01000193)
}
