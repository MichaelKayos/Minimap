import { api } from '../app/api'
import { opensNewTab } from '../frame/tab-bar'

/**
 * Ob ein Klick in einem neuen Tab öffnet (app-rahmen/92, Entscheidung 5): Mittelklick oder Mod+Klick, Mod ist Cmd
 * unter macOS und Strg sonst. Der Explorer fragt nur den Mittelklick, denn Mod+Klick wählt dort aus.
 */
export function useNewTabClick(): (event: MouseEvent) => boolean {
  const isMac = api.host.id === 'darwin'
  return (event) => opensNewTab(event, isMac)
}
