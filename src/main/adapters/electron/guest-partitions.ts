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
  /** Ein Tab gibt sie frei; der letzte leert sie und wartet darauf. */
  release(partition: string): Promise<void>
}

export function createGuestPartitions(
  clear: (partition: string) => Promise<void>,
  logError: (operation: string, error: unknown) => void
): GuestPartitions {
  const users = new Map<string, number>()
  const clearing = new Map<string, Promise<void>>()
  return {
    acquire(partition) {
      users.set(partition, (users.get(partition) ?? 0) + 1)
    },
    ready: (partition) => clearing.get(partition) ?? Promise.resolve(),
    release(partition) {
      const left = (users.get(partition) ?? 0) - 1
      if (left > 0) {
        users.set(partition, left)
        return Promise.resolve()
      }
      users.delete(partition)
      const done = Promise.resolve()
        .then(() => clear(partition))
        .catch((error: unknown) => logError('Partition eines Browser-Tabs leeren', error))
        .finally(() => {
          if (clearing.get(partition) === done) clearing.delete(partition)
        })
      clearing.set(partition, done)
      return done
    }
  }
}
