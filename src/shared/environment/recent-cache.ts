/**
 * Ein Speicher mit Obergrenze (A10): Ist er voll, fällt das am längsten nicht
 * Benutzte heraus. Eine `Map` hält die Reihenfolge des Einfügens, darum kommt
 * ein benutzter Eintrag ans Ende.
 */
export class RecentCache<Key, Value> {
  readonly #entries = new Map<Key, Value>()

  readonly limit: number
  constructor(limit: number) {
    this.limit = limit
  }

  get size(): number {
    return this.#entries.size
  }

  get(key: Key): Value | undefined {
    if (!this.#entries.has(key)) return undefined
    const value = this.#entries.get(key) as Value
    this.#entries.delete(key)
    this.#entries.set(key, value)
    return value
  }

  set(key: Key, value: Value): void {
    this.#entries.delete(key)
    this.#entries.set(key, value)
    while (this.#entries.size > this.limit) {
      this.#entries.delete(this.#entries.keys().next().value as Key)
    }
  }

  delete(key: Key): void {
    this.#entries.delete(key)
  }
}
