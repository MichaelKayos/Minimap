/**
 * Die flüchtigen Partitionen der Gäste (S9, Spike 03 und 04): eine je
 * registrierter Quelle, von ihren Tabs gemeinsam genutzt und beim Schließen des
 * letzten geleert. Eine Partition bleibt bis zum Ende der App (etwa 0,7 MB),
 * darum wiederverwendet statt je Öffnen neu. Ohne Electron: Das Leeren kommt als
 * Funktion herein.
 */
interface GuestPartitions {
  /** Ein Tab nutzt die Partition. */
  acquire(partition: string): void
  /** Wartet, bis ein laufendes Leeren fertig ist; erst dann lädt ein neuer Gast. */
  ready(partition: string): Promise<void>
  /**
   * Ein Tab gibt sie frei; der letzte leert sie und wartet darauf. `true` nur,
   * wenn sie jetzt unbenutzt und geleert ist; scheitert das Leeren, `false`.
   */
  release(partition: string): Promise<boolean>
}

export function createGuestPartitions(
  clear: (partition: string) => Promise<void>,
  logError: (operation: string, error: unknown) => void
): GuestPartitions {
  const users = new Map<string, number>()
  const clearing = new Map<string, Promise<boolean>>()
  return {
    acquire(partition) {
      users.set(partition, (users.get(partition) ?? 0) + 1)
    },
    ready: async (partition) => void (await clearing.get(partition)),
    release(partition) {
      const left = (users.get(partition) ?? 0) - 1
      if (left > 0) {
        users.set(partition, left)
        return Promise.resolve(false)
      }
      users.delete(partition)
      const done = Promise.resolve()
        .then(() => clear(partition))
        .then(
          () => true,
          (error: unknown) => {
            logError('Partition eines Browser-Tabs leeren', error)
            return false
          }
        )
        .finally(() => {
          if (clearing.get(partition) === done) clearing.delete(partition)
        })
      clearing.set(partition, done)
      return done
    }
  }
}
