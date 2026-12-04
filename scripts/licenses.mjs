// Legt vor dem Packen die Lizenzen nach build/licenses (Q14): die der
// mitgelieferten Schrift und eine Datei mit den Lizenzen aller Pakete, die im
// Paket stecken. Das sind die Laufzeit-Pakete des Hauptprozesses und die, die
// Vite in die Oberfläche bündelt, jeweils samt ihren Abhängigkeiten.
//
// `node scripts/licenses.mjs`
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const target = join(root, 'build', 'licenses')
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

/** Was Vite in out/renderer bündelt; steht in devDependencies, landet aber im Paket. */
export const BUNDLED_IN_RENDERER = ['vue', 'pinia', '@xterm/xterm', '@xterm/addon-fit', '@xterm/addon-web-links', '@xterm/addon-webgl', 'shiki', 'markdown-it', 'pele']

/** Sucht ein Paket wie Node: im eigenen node_modules, dann weiter oben. */
function packageDir(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name)
    if (existsSync(join(candidate, 'package.json'))) return candidate
    if (dirname(dir) === dir) return undefined
  }
}

const found = new Map()
function collect(name, from) {
  const dir = packageDir(name, from)
  if (!dir || found.has(dir)) return
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  found.set(dir, pkg)
  for (const dependency of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) collect(dependency, dir)
}

for (const name of [...Object.keys(manifest.dependencies), ...BUNDLED_IN_RENDERER]) collect(name, root)

function licenseText(dir) {
  const file = readdirSync(dir).find((entry) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(entry))
  return file ? readFileSync(join(dir, file), 'utf8').trim() : undefined
}

const sections = [...found]
  .map(([dir, pkg]) => ({ name: pkg.name, version: pkg.version, license: pkg.license ?? pkg.licenses?.map?.((l) => l.type).join(' OR ') ?? 'unbekannt', text: licenseText(dir) }))
  .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
  .filter((item, index, all) => index === 0 || item.name !== all[index - 1].name || item.version !== all[index - 1].version)

const out = [
  `Lizenzen der Pakete in ${manifest.productName ?? 'Minimap'} ${manifest.version}`,
  `Erzeugt von scripts/licenses.mjs, ${sections.length} Pakete.`,
  '',
  ...sections.flatMap(({ name, version, license, text }) => [
    '='.repeat(78),
    `${name} ${version} (${license})`,
    '='.repeat(78),
    text ?? '(Keine Lizenzdatei im Paket; Lizenz laut package.json siehe oben.)',
    ''
  ])
].join('\n')

mkdirSync(target, { recursive: true })
writeFileSync(join(target, 'THIRD-PARTY-LICENSES.txt'), out)
copyFileSync(join(root, 'src', 'renderer', 'src', 'assets', 'fonts', 'CascadiaMono-OFL.txt'), join(target, 'CascadiaMono-OFL.txt'))
console.log(`Lizenzen: ${sections.length} Pakete und Cascadia Mono nach ${target}`)
