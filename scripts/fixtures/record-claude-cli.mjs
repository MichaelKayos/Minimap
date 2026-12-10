// Zeichnet die Ausgaben von `claude` für eine neue Version unter
// `fixtures/claude-cli/<version>/` neu auf (siehe docs/howto/fixtures-neue-claude-version.md).
//
// Es ruft nur Befehle auf, die kein Modell anfragen, nichts kosten und nichts
// in Claude Code ändern: `--version`, `agents --json`, `agents --json --all`,
// `attach --help`. Die Aufnahmen mit `--bg` und die Zustände `blocked`,
// `stopped`, `failed` entstehen aus echten Sessions und bleiben Handarbeit.
//
// Aufruf: node scripts/fixtures/record-claude-cli.mjs <Ausgabeordner>
// Beispiel: node scripts/fixtures/record-claude-cli.mjs fixtures/claude-cli/2.1.341
// Der Ordnername muss die Version sein, die `claude --version` meldet.
import { execFile } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'

/**
 * Dateiname in der Aufnahme, dazu die Argumente. Die Namen folgen `fixtures/claude-cli/2.1.336/`.
 * @type {[string, string[]][]}
 */
const recordings = [
  ['agents.json', ['agents', '--json']],
  ['agents-all.json', ['agents', '--json', '--all']],
  ['attach-help.stdout.txt', ['attach', '--help']]
]

/** Ruft `claude` auf. Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Wurf. */
const run = (args) =>
  new Promise((done) => {
    execFile(
      'claude',
      args,
      // Unter Windows ist `claude` oft ein `.cmd` von npm.
      { shell: process.platform === 'win32', maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => done({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout, stderr })
    )
  })

const [target] = process.argv.slice(2)
if (!target) {
  console.error('Aufruf: node scripts/fixtures/record-claude-cli.mjs <Ausgabeordner>, etwa fixtures/claude-cli/2.1.341')
  process.exit(2)
}
const outDir = resolve(target)

const versionRun = await run(['--version'])
const version = /^\s*(\d+\.\d+\.\d+\S*)/.exec(versionRun.stdout)?.[1]
if (versionRun.code !== 0 || !version) {
  console.error('`claude --version` lieferte keine Version.')
  process.exit(1)
}
if (basename(outDir) !== version) {
  console.error(`Der Ordner heißt „${basename(outDir)}“, das installierte claude ist ${version}.`)
  process.exit(2)
}
if ((await readdir(outDir).catch(() => [])).length > 0) {
  console.error(`${outDir} ist nicht leer; nichts wird überschrieben.`)
  process.exit(2)
}

await mkdir(outDir, { recursive: true })
for (const [file, args] of recordings) {
  const { code, stdout, stderr } = await run(args)
  if (code !== 0) {
    console.error(`claude ${args.join(' ')} endete mit ${code}: ${stderr.trim()}`)
    process.exit(1)
  }
  await writeFile(resolve(outDir, file), stdout)
  console.log(`${file}: ${stdout.length} Zeichen`)
}
console.log(`Aufgezeichnet für Claude Code ${version} in ${outDir}. Pfade und Namen vor dem Einchecken anonymisieren.`)
