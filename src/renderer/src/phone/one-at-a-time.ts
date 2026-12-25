/**
 * Lädt nie zweimal zugleich: Wer während des Ladens ruft, bekommt danach noch einen frischen Stand, solange `wanted`
 * gilt. Fertig, wenn der neueste Stand da ist.
 */
export function oneAtATime(load: () => Promise<void>, wanted: () => boolean): () => Promise<void> {
  let running: Promise<void> | undefined
  let again = false

  async function loop(): Promise<void> {
    do {
      again = false
      await load()
    } while (again && wanted())
    running = undefined
  }
  return () => {
    again = true
    return (running ??= loop())
  }
}
