import type { IBuffer, IDisposable, ILinkProvider } from '@xterm/xterm'
import type { PathPlatform } from '../../../shared/path-containment'
import { fileLinkContext, fileLinkProvider, type FileLinkSetup } from '../terminal/file-links'
import { useTerminalLinks } from './use-terminal-links'

interface SessionLinkInputs {
  buffer: () => IBuffer
  /** Im Vollbild, also bedienbar. */
  fullscreen: () => boolean
  /** Der Ordner der Umgebung und der Arbeitsordner der Session. */
  root: () => string | undefined
  cwd: () => string | undefined
  platform: PathPlatform
}

/** Was die Links prüfen und öffnen; das Terminal reicht API und `useOpenFile` herein. */
interface SessionLinkServices {
  existing: FileLinkSetup['existing']
  open: FileLinkSetup['open']
  /** Die Rückfrage ist weg, das Terminal darf die Tastatur wieder nehmen. */
  answered: () => void
}

/**
 * Links im Terminal einer Session (infrastructure/27): Adressen, Links des Programms (OSC 8) und
 * Dateipfade (terminal/59). Dateipfade gelten nur im Vollbild, relativ zum Arbeitsordner der
 * Session oder zur Umgebung, und nur für vorhandene Dateien.
 */
export function useSessionLinks(inputs: SessionLinkInputs, services: SessionLinkServices) {
  const fileLinks: FileLinkSetup = {
    buffer: inputs.buffer,
    context: () =>
      fileLinkContext({
        fullscreen: inputs.fullscreen(),
        root: inputs.root(),
        cwd: inputs.cwd(),
        platform: inputs.platform
      }),
    existing: services.existing,
    // Wie Cmd+P; `:42-50` geht zu Zeile 42, ohne Auswahl (terminal/60).
    open: services.open
  }
  const links = useTerminalLinks(inputs.buffer, fileLinks, services.answered)
  // Für Links, die das Programm selbst als Link ausgibt (OSC 8). Auch `file://`;
  // was nicht ins Web führt, entscheidet `activateLink`.
  const linkHandler = {
    allowNonHttpProtocols: true,
    activate: links.activateLink,
    hover: links.hoverLink,
    leave: links.leaveLink
  }
  let registration: IDisposable | undefined

  /** Meldet die Dateipfade beim Terminal an, sobald es steht. */
  function register(terminal: { registerLinkProvider: (provider: ILinkProvider) => IDisposable }): void {
    registration = terminal.registerLinkProvider(fileLinkProvider(fileLinks))
  }

  function dispose(): void {
    registration?.dispose()
  }

  return { ...links, linkHandler, register, dispose }
}
