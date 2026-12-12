/** Kontur und Farbe der Dateityp-Symbole in Explorer, Suche und Vorschau. */
const paths = {
  file: 'M5 2.8h6l4 4v10.4H5zM11 3v4h4',
  code: 'm7 6-4 4 4 4m6-8 4 4-4 4m-2-9-2 10',
  markdown:
    'M4 5h12a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 16 15H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 5Zm1 7V8l2 2 2-2v4m4-4v4m-1.6-1.4 1.6 1.5 1.6-1.5',
  braces:
    'M7.4 3.5H6c-1 0-1.5.5-1.5 1.5v2.8L2.8 10l1.7 2.2V15c0 1 .5 1.5 1.5 1.5h1.4m5.2-13H14c1 0 1.5.5 1.5 1.5v2.8l1.7 2.2-1.7 2.2V15c0 1-.5 1.5-1.5 1.5h-1.4',
  image:
    'M5 3h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 11 3-3 2.5 2.5 3-4L17 13M8.8 7.5a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0Z',
  terminal: 'M4.5 4h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1 4 2 2-2 2m4.5 0h4',
  play: 'm7 4 8.5 6L7 16z',
  lock: 'M6 9V7a4 4 0 1 1 8 0v2m-9 0h10v7H5zm5 3v1.5',
  archive: 'M3 3.5h14v4H3zm1.5 4V16h11V7.5m-7 3h3'
}

const types: [keyof typeof paths, string, string[]][] = [
  ['code', 'var(--file-blue)', ['ts', 'tsx', 'mts', 'cts', 'py', 'go', 'c', 'h', 'cpp', 'hpp', 'cc', 'm']],
  ['code', 'var(--file-yellow)', ['js', 'jsx', 'mjs', 'cjs']],
  ['code', 'var(--file-green)', ['vue']],
  ['code', 'var(--file-orange)', ['html', 'htm', 'xml', 'rs', 'swift']],
  ['code', 'var(--file-purple)', ['css', 'scss', 'sass', 'less']],
  ['code', 'var(--file-red)', ['java', 'kt']],
  [
    'braces',
    'var(--file-yellow)',
    ['json', 'jsonc', 'jsonl', 'yml', 'yaml', 'toml', 'ini', 'conf', 'config', 'plist', 'env']
  ],
  ['markdown', 'var(--file-indigo)', ['md', 'markdown', 'mdx']],
  ['image', 'var(--file-purple)', ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico', 'icns']],
  ['terminal', 'var(--file-green)', ['sh', 'zsh', 'bash', 'command', 'ps1']],
  ['play', 'var(--file-orange)', ['mp3', 'mp4', 'mov', 'wav', 'm4a', 'webm']],
  ['file', 'var(--file-red)', ['pdf']],
  ['archive', 'var(--muted)', ['zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'dmg']],
  ['lock', 'var(--muted)', ['lock']],
  ['file', 'var(--file-orange)', ['gitignore', 'gitattributes', 'gitmodules', 'gitkeep']]
]

const byExtension = new Map(
  types.flatMap(([shape, color, extensions]) =>
    extensions.map((extension) => [extension, { path: paths[shape], color }] as const)
  )
)
const plainFile = { path: paths.file, color: 'var(--muted)' }

export function fileIcon(name: string): { path: string; color: string } {
  // Bei `.gitignore` oder `.env` ist alles nach dem Punkt die Endung.
  const lower = name.toLowerCase()
  const extension = lower.startsWith('.env.') ? 'env' : lower.slice(lower.lastIndexOf('.') + 1)
  return (lower.includes('.') ? byExtension.get(extension) : undefined) ?? plainFile
}

export function folderIcon(expanded: boolean): { path: string; color: string } {
  const path = expanded
    ? 'M3 16V5.8a1 1 0 0 1 1-1h4l1.5 1.8H16a1 1 0 0 1 1 1v1.3M3 16l2.4-6.1a1 1 0 0 1 .95-.7H18l-2.5 6.1a1 1 0 0 1-.95.7Z'
    : 'M2.5 15.5v-10a1 1 0 0 1 1-1h4l2 2h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z'
  return { path, color: 'var(--file-folder)' }
}
