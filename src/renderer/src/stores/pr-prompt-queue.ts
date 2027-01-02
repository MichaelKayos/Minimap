/** Eine erste Abfrage pro Formular. Auch eine bereits fällige Sicherung wartet auf
 * die geladene Revision. Nach einem Schreibkonflikt bleibt die eigene Eingabe stehen. */
export function prPromptQueue<T extends { prompt: string; revision?: string }>(
  read: (draft: T) => Promise<boolean | 'storage'>,
  write: (draft: T, submitting: boolean) => Promise<boolean>
) {
  const unread = new WeakMap<T, false | 'storage'>()
  const warned = new WeakMap<T, string>()
  const queue = new WeakMap<T, Promise<unknown>>()

  async function restorePrompt(draft: T) {
    const pending = queue.get(draft)
    if (pending) {
      await pending
      return
    }
    const reading = read(draft)
    queue.set(draft, reading)
    try {
      const result = await reading
      if (result === true) unread.delete(draft)
      else unread.set(draft, result)
      if (result !== 'storage') warned.delete(draft)
    } finally {
      if ((!draft.prompt || unread.has(draft)) && queue.get(draft) === reading) queue.delete(draft)
    }
  }

  function savePrompt(draft: T, submitting = false) {
    const text = draft.prompt
    // Nur eine neue Aktion versucht das Lesen erneut. Eine wartende Sicherung
    // darf nach einem Lesefehler weder überschreiben noch versenden.
    if (unread.has(draft) && !queue.has(draft)) void restorePrompt(draft)
    const saved = (queue.get(draft) ?? Promise.resolve())
      .then(async () => {
        if (unread.has(draft)) {
          // Nur ein zweiter bewusster Klick darf die Reparatur mit leerer Basis
          // versuchen. Ohne Antwort oder bei geändertem Text bleibt der Start gesperrt.
          if (!submitting || unread.get(draft) !== 'storage' || draft.prompt !== text) return false
          if (warned.get(draft) !== text) {
            warned.set(draft, text)
            return false
          }
          warned.delete(draft)
          const ok = await write(draft, true)
          if (ok && draft.revision) unread.delete(draft)
          return ok
        }
        // Erst nach dem Klick hinzugekommenen Text sichern, vor dem Versand aber zeigen.
        const changed = submitting && draft.prompt !== text
        const ok = await write(draft, submitting && !changed)
        return ok && changed ? ('promptChanged' as const) : ok
      })
      .catch(() => false)
      .finally(() => {
        if (unread.has(draft) && queue.get(draft) === saved) queue.delete(draft)
      })
    queue.set(draft, saved)
    return saved
  }
  return { restorePrompt, savePrompt }
}
