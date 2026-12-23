/**
 * Die Gäste des Kerns im Zusammenbau (erweiterungen/30): Chat-Vorschau der nativen Sessions und Browser-Tabs auf
 * einem Gast-Motor (`src/main/chat-preview/`). Sie entstehen vor dem Studio und laufen ohne es; das Studio meldet
 * seine Quellen und seine Ablage der Aufnahmen über `register` an (`browserTabsOf`).
 */
import { previewGuests, type GuestParts } from '../chat-preview'
import type { BrowserHost } from '../ports/browser-host'

interface GuestSources extends Omit<GuestParts, 'browserHost'> {
  parts: {
    browserHost(log: GuestParts['log'], consoleLine?: (tabId: string, line: string) => void): BrowserHost
  }
}

export const createGuests = ({ parts, ...guests }: GuestSources) =>
  previewGuests({ ...guests, browserHost: (log, line) => parts.browserHost(log, line) })
