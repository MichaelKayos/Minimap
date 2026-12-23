// Ein Weg in die Terminals (terminal/76, ADR 0026 Q40): `write`, `resize` und `kill` eines `PtyHandle` meldet ESLint
// (`ptyHandleControl` in eslint.config.js) im Hauptprozess außer in src/main/terminal. Die Regel prüft am Typ, darum
// braucht jeder Fall eine echte Datei, die ein tsconfig kennt (wie tests/lint/typbasiert.test.ts); ESLint prüft den
// Text, als stünde er dort.
import { globSync } from 'node:fs'
import { sources } from './quellen'
import { dirname, relative } from 'node:path'
import { ESLint } from 'eslint'
import { beforeAll, describe, expect, it } from 'vitest'
import config, { ptyHandleOwners } from '../../eslint.config.js'

const RULE = 'minimap/pty-handle-control'
const eslint = new ESLint({ cwd: process.cwd(), overrideConfigFile: true, baseConfig: config })

/** Die Befunde der Regel; Parserfehler zählen mit, damit kein Fall still durchgeht. */
async function findings(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath })
  return (result?.messages ?? [])
    .filter((message) => message.ruleId === null || message.ruleId === RULE)
    .map((message) => `${message.ruleId}: ${message.message.split(' ').slice(0, 3).join(' ')}`)
}

/** Eine Datei, die es gibt und die ein tsconfig kennt. Das Muster nennt den Ordner, nicht die Datei. */
function real(glob: string): string {
  const found = globSync(glob).find((file) => !/\.(test|d)\.ts$/.test(file))
  if (found === undefined) throw new Error(`Keine Datei für ${glob}. Der Test braucht eine echte Datei.`)
  return found
}

/** Der Import des Ports von `file` aus. */
const portImport = (file: string): string =>
  `import type { PtyHandle } from '${relative(dirname(file), 'src/main/ports/pty').replaceAll('\\', '/')}'\n`

const outside = [
  real('src/main/git/*.ts'),
  real('src/main/chat-preview/*.ts'),
  real('src/main/ipc/routes/*.ts'),
  real('src/main/app/*.ts'),
  real('src/main/adapters/node-pty/*.ts')
]
const inside = [real('src/main/terminal/*.ts')]

const control = (name: string) => [`${RULE}: ${name} eines PtyHandle`]

// Erst lintText startet den Project Service für den Hauptprozess. Unter Last
// dauerte dieser einmalige Aufbau auf Windows bis zu 517 s. Er gehört zum
// Aufbau der Suite und soll nicht die Frist der ersten Regelprobe verbrauchen.
beforeAll(async () => {
  const [result] = await eslint.lintText('export {}', { filePath: outside[0]! })
  expect(result?.fatalErrorCount).toBe(0)
}, 600_000)

describe('Ein Weg in die Terminals (terminal/76)', { timeout: 120_000 }, () => {
  it('erlaubt die Aufrufe nur in src/main/terminal', () => {
    expect(ptyHandleOwners).toEqual(['src/main/terminal/**'])
  })

  it.each([
    ['write', 'handle.write("x")'],
    ['resize', 'handle.resize(80, 24)'],
    ['kill', "handle.kill('force')"],
    ['write', 'maybe?.write("x")'],
    ['kill', "picked.kill('terminate')"],
    ['kill', "handle['kill']('hangup')"],
    ['write', 'const send = handle.write.bind(handle)\nsend("x")'],
    ['kill', 'const { kill } = handle\nkill("force")'],
    ['resize', 'setTimeout(() => maybe?.resize(1, 1))']
  ])('meldet %s eines PtyHandle außerhalb von src/main/terminal: %s', async (name, line) => {
    for (const file of outside) {
      const code = `${portImport(file)}export function probe(handle: PtyHandle, maybe: PtyHandle | undefined, picked: Pick<PtyHandle, 'kill'>): void {\n${line}\n}\n`
      expect([file, await findings(file, code)]).toEqual([file, control(name)])
    }
  })

  it('lässt dieselben Aufrufe in src/main/terminal durch', async () => {
    for (const file of inside) {
      const code = `${portImport(file)}export function probe(handle: PtyHandle): void {\nhandle.write('x')\nhandle.resize(80, 24)\nhandle.kill('force')\nconst { kill } = handle\nkill('hangup')\n}\n`
      expect([file, await findings(file, code)]).toEqual([file, []])
    }
  })

  it('lässt andere write, resize und kill durch: Stream, Prozess, eigenes Objekt, Lesen am Handle', async () => {
    for (const file of outside) {
      const code =
        `${portImport(file)}export function probe(handle: PtyHandle, out: NodeJS.WritableStream, own: { write(text: string): void; kill(): void; resize(): void }): void {\n` +
        "out.write('x')\nprocess.kill(1, 'SIGTERM')\nown.write('x')\nown.kill()\nown.resize()\nvoid handle.tree()\nhandle.pause()\nconst { started } = handle\nvoid started\n}\n"
      expect([file, await findings(file, code)]).toEqual([file, []])
    }
  })

  it('findet im Hauptprozess heute keinen Verstoß', async () => {
    const users = sources
      .filter(
        ({ file, text }) =>
          file.startsWith('src/main/') && file.endsWith('.ts') && !file.endsWith('.d.ts') && /ports\/pty'/.test(text)
      )
      .map(({ file }) => file)
    expect(users.length).toBeGreaterThan(5)
    const results = await eslint.lintFiles(users)
    const found = results.flatMap((result) =>
      result.messages
        .filter((message) => message.ruleId === RULE)
        .map((message) => `${relative(process.cwd(), result.filePath)}:${message.line}`)
    )
    expect(found).toEqual([])
  })
})
