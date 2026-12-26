/** Text in die Zwischenablage des Handys; `false`, wenn der Browser es nicht zulässt. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export const isImage = ({ type }: { type: string }): boolean => type.startsWith('image/')

/** Ob dieser Browser Bilder auf Knopfdruck aus der Zwischenablage gibt. */
export const pastesImages = (): boolean => typeof navigator.clipboard?.read === 'function'

/** Die Bilder der Zwischenablage; auf dem iPhone fragt iOS dafür mit „Einfügen“ nach. Wirft, wenn es nicht darf. */
export async function copiedImages(): Promise<Blob[]> {
  const items = await navigator.clipboard.read()
  const found = items.map((item) => {
    const type = item.types.find((name) => isImage({ type: name }))
    return type === undefined ? undefined : item.getType(type)
  })
  return (await Promise.all(found)).filter((blob) => blob !== undefined)
}
