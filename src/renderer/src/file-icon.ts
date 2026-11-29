/** Das Symbol einer Datei im Explorer: ein kurzes Zeichen in der Farbe des Typs. */
export interface FileIcon {
  label: string
  color: string
}

const blue = '#519aba'
const yellow = '#cbcb41'
const green = '#8dc149'
const orange = '#e37933'
const purple = '#a074c4'
const red = '#cc3e44'
const gray = '#8a8f93'

const types: [FileIcon, string[]][] = [
  [{ label: 'TS', color: blue }, ['ts', 'tsx', 'mts', 'cts']],
  [{ label: 'JS', color: yellow }, ['js', 'jsx', 'mjs', 'cjs']],
  [{ label: 'V', color: green }, ['vue']],
  [{ label: '{}', color: yellow }, ['json', 'jsonc', 'jsonl']],
  [{ label: 'M↓', color: blue }, ['md', 'markdown', 'mdx']],
  [{ label: '<>', color: orange }, ['html', 'htm', 'xml']],
  [{ label: '#', color: blue }, ['css', 'scss', 'sass', 'less']],
  [{ label: 'PY', color: blue }, ['py']],
  [{ label: 'RS', color: orange }, ['rs']],
  [{ label: 'GO', color: blue }, ['go']],
  [{ label: 'SW', color: orange }, ['swift']],
  [{ label: 'C', color: blue }, ['c', 'h', 'cpp', 'hpp', 'cc', 'm']],
  [{ label: 'JV', color: red }, ['java', 'kt']],
  [{ label: '$', color: green }, ['sh', 'zsh', 'bash', 'command', 'ps1']],
  [{ label: '!', color: purple }, ['yml', 'yaml']],
  [{ label: '⚙', color: gray }, ['toml', 'ini', 'conf', 'config', 'plist', 'env']],
  [{ label: '▣', color: purple }, ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'icns']],
  [{ label: '▶', color: orange }, ['mp3', 'mp4', 'mov', 'wav', 'm4a', 'webm']],
  [{ label: 'PDF', color: red }, ['pdf']],
  [{ label: 'ZIP', color: gray }, ['zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'dmg']],
  [{ label: '🔒︎', color: gray }, ['lock']],
  [{ label: '◆', color: orange }, ['gitignore', 'gitattributes', 'gitmodules', 'gitkeep']]
]

const byExtension = new Map(
  types.flatMap(([icon, extensions]) => extensions.map((extension) => [extension, icon] as const))
)

const other: FileIcon = { label: '≡', color: gray }

export function fileIcon(name: string): FileIcon {
  // Bei `.gitignore` oder `.env` ist alles nach dem Punkt die Endung.
  const lower = name.toLowerCase()
  const extension = lower.startsWith('.env.') ? 'env' : lower.slice(lower.lastIndexOf('.') + 1)
  return (lower.includes('.') ? byExtension.get(extension) : undefined) ?? other
}
