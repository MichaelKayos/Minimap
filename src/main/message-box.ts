/** Eine Meldung oder Rückfrage der App. */
import { dialog, type BaseWindow, type MessageBoxOptions } from 'electron'

/** Über dem Fenster, ohne eines für sich. Das Ergebnis ist der gewählte Knopf. */
export async function showMessage(
  window: BaseWindow | null,
  options: MessageBoxOptions
): Promise<number> {
  const shown = window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options)
  return (await shown).response
}
