/** Was die Oberfläche über das System weiß, auf dem die App läuft. */
export interface HostInfo {
  id: 'darwin' | 'win32' | 'linux'
  /** Build-Nummer von Windows. xterm.js rechnet damit Umbruch und Größe für ConPTY. */
  windowsBuild?: number
}

/** `version` wie `os.release()` oder `process.getSystemVersion()`, etwa „10.0.26300“. */
export function hostInfo(platform: string, version: string): HostInfo {
  if (platform === 'linux') return { id: 'linux' }
  if (platform !== 'win32') return { id: 'darwin' }
  const build = Number(version.split('.')[2])
  return Number.isInteger(build) && build > 0 ? { id: 'win32', windowsBuild: build } : { id: 'win32' }
}
