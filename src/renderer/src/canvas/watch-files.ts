/** Meldet dem Hauptprozess die sichtbaren Dateien, aber nur bei anderer Menge (oder erzwungen). */
export function createWatchReporter(send: (files: string[]) => void): {
  report(files: string[], force?: boolean): void
} {
  let last: string | undefined
  return {
    report(files, force = false) {
      const key = files.join('\n')
      if (!force && key === last) return
      last = key
      send(files)
    }
  }
}
