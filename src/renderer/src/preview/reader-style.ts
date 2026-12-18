import type { ReaderSettings } from '../../../shared/settings'

const widths = { narrow: '610px', normal: '780px', full: '100%' }
const spacing = { workspace: 1.52, compact: 1.45, normal: 1.7, relaxed: 1.9 }

/** Die Werte gelten nur am Artikel der Datei. Auch in einem geteilten Fenster bleibt der Chat unverändert. */
export function readerStyle(settings: ReaderSettings) {
  return {
    '--reader-font': `var(--reader-${settings.font})`,
    '--reader-size': `${settings.size}px`,
    '--reader-width': widths[settings.width],
    '--reader-leading': spacing[settings.leading],
    '--reader-metadata': settings.metadata ? 'block' : 'none'
  }
}
