// Die Fälle, die die Lint-Tests teilen: ausgedachte Dateien (`probe.ts`) je Ort, an denen ESLint den
// Text prüft, als stünde er dort, und an denen fallow die Richtungen in einem ausgedachten Baum prüft.
// Es sind keine Dateien des Quelltexts: Ein Umzug unter src/ bricht sie nicht (quality/33).
// Nur die Ordner zählen, die die Regeln nennen.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { eslintWithoutTypes } from './ohne-typen'

export const probe = {
  // Hauptprozess
  main: 'src/main/sessions/probe.ts',
  mainTest: 'src/main/sessions/probe.test.ts',
  mainRoot: 'src/main/probe.ts',
  environment: 'src/main/environment/probe.ts',
  page: 'src/main/page/probe.ts',
  windows: 'src/main/windows/probe.ts',
  menu: 'src/main/menu/probe.ts',
  explorer: 'src/main/explorer/probe.ts',
  workflow: 'src/main/workflow/probe.ts',
  workflowTest: 'src/main/workflow/probe.test.ts',
  setup: 'src/main/setup/probe.ts',
  app: 'src/main/app/probe.ts',
  ipc: 'src/main/ipc/probe.ts',
  ipcRoute: 'src/main/ipc/routes/probe.ts',
  ports: 'src/main/ports/probe.ts',
  // Adapter
  electronAdapter: 'src/main/adapters/electron/probe.ts',
  ptyAdapter: 'src/main/adapters/node-pty/probe.ts',
  platformAdapter: 'src/main/adapters/platform/probe.ts',
  chokidarAdapter: 'src/main/adapters/chokidar/probe.ts',
  ripgrepAdapter: 'src/main/adapters/ripgrep/probe.ts',
  filesAdapter: 'src/main/adapters/node-files/probe.ts',
  claudeDataAdapter: 'src/main/adapters/claude-data/probe.ts',
  // Die Minimap-Agenten (agents-actors-and-personas/71)
  agents: 'src/main/agents/probe.ts',
  agentsShared: 'src/shared/agents/probe.ts',
  // übrige Schichten und Tests
  shared: 'src/shared/probe.ts',
  preload: 'src/preload/probe.ts',
  extensionHost: 'src/extension-host/probe.ts',
  renderer: 'src/renderer/src/probe/probe.ts',
  rendererTest: 'src/renderer/src/probe/probe.test.ts',
  rendererApi: 'src/renderer/src/app/probe.ts',
  vue: 'src/renderer/src/components/Probe.vue',
  componentTs: 'src/renderer/src/components/probe/probe.ts',
  store: 'src/renderer/src/stores/probe.ts',
  composable: 'src/renderer/src/composables/use-probe.ts',
  language: languageFile(),
  unitTest: 'tests/unit/main/probe.test.ts',
  sharedTest: 'tests/unit/shared/probe.test.ts',
  rendererUnitTest: 'tests/unit/renderer/src/components/probe.test.ts',
  testHelper: 'tests/unit/probe-builders.ts'
}

const eslint = eslintWithoutTypes()

/**
 * Die eine Datei, die eine Zone der Oberfläche nennt: die Sprache (`renderer-language`, architecture/109). Der Pfad
 * kommt aus .fallowrc.jsonc, damit ein Umzug ihn nicht hier bricht.
 */
function languageFile(): string {
  const config = JSON.parse(readFileSync('.fallowrc.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')) as {
    boundaries: { zones: { name: string; patterns: string[] }[] }
  }
  const pattern = config.boundaries.zones.find((zone) => zone.name === 'renderer-language')?.patterns[0]
  if (!pattern) throw new Error('Die Zone renderer-language fehlt in .fallowrc.jsonc.')
  return pattern
}

/** Die Befunde, nach Regel sortiert: So bleibt die Reihenfolge fest, wenn eine Zeile zwei Regeln trifft. */
export async function findings(filePath: string, code: string, linter = eslint): Promise<string[]> {
  const [result] = await linter.lintText(code, { filePath })
  return (result?.messages ?? []).map((message) => `${message.ruleId}: ${message.message}`).sort()
}

/** Eine Zeile TypeScript als Inhalt der Datei; in .vue-Dateien steht sie im Skript. */
export function source(file: string, line: string): string {
  return file.endsWith('.vue')
    ? `<script setup lang="ts">\n${line}\n</script>\n<template><span /></template>\n`
    : `${line}\n`
}

/** Der relative Importpfad von `from` nach `to`, ohne `.ts`. */
function importPath(from: string, to: string): string {
  const path = relative(dirname(from), to.replace(/\.ts$/, '')).split(sep).join('/')
  return path.startsWith('.') ? path : `./${path}`
}

const fallow = createRequire(import.meta.url).resolve('fallow/bin/fallow')

/**
 * Die Richtungen zwischen den Zonen, die fallow meldet (`from → to`), für einen ausgedachten Baum mit der
 * echten Konfiguration: Jede Datei aus `imports` importiert jede ihrer Zieldateien; jede Zieldatei gibt es.
 * `config`: .fallowrc.jsonc (Schichten) oder .fallowrc.main.jsonc (Ordner des Hauptprozesses, architecture/108).
 * `text`: der Inhalt einer erzeugten Konfiguration, die es im Repo nicht gibt (Rahmen, oberflaechen-architektur/17).
 * Eine Datei ohne Zone (`boundaries.coverage`) steht als `datei → (keine Zone)` in der Liste.
 */
export function boundaryViolations(
  imports: Record<string, string[]>,
  config = '.fallowrc.jsonc',
  text?: string
): string[] {
  const root = mkdtempSync(join(tmpdir(), 'minimap-grenzen-'))
  const write = (file: string, text: string): void => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  try {
    for (const file of ['.fallowrc.jsonc', '.fallowrc.main.jsonc']) write(file, readFileSync(file, 'utf8'))
    if (text !== undefined) write(config, text)
    write('package.json', '{ "name": "probe", "private": true }\n')
    const files = new Map(
      [...Object.values(imports).flat(), ...Object.keys(imports)].map((file) => [file, [] as string[]])
    )
    for (const [from, targets] of Object.entries(imports)) files.set(from, targets)
    for (const [file, targets] of files) {
      const lines = targets.map((to, index) => `import { probe as p${index} } from '${importPath(file, to)}'`)
      const code = `${lines.join('\n')}\nexport const probe = [${targets.map((_, index) => `p${index}`).join(', ')}]\n`
      write(file, file.endsWith('.vue') ? `<script lang="ts">\n${code}</script>\n` : code)
    }
    const run = spawnSync(
      process.execPath,
      [fallow, 'architecture', '--boundaries', '--format', 'json', '--config', config],
      { cwd: root, encoding: 'utf8' }
    )
    if (run.status !== 0 && run.status !== 1) throw new Error(`fallow endete mit ${run.status}: ${run.stderr}`)
    const result = JSON.parse(run.stdout) as {
      boundary_violations: { from_path: string; to_path: string }[]
      boundary_coverage_violations: { path: string }[]
    }
    return [
      ...result.boundary_violations.map(({ from_path, to_path }) => `${from_path} → ${to_path}`),
      ...result.boundary_coverage_violations.map(({ path }) => `${path} → (keine Zone)`)
    ].sort()
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
