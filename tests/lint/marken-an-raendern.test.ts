// Marken für Pfade nur an den Rändern (architecture/103): `entryPath()` und `absolutePath()` aus einem `string` meldet
// ESLint (`brandFromString` in eslint.config.js) überall außer in den Adaptern, beim Öffnen der Umgebung, bei den
// Ordnern der App und in `shared/brands.ts`. `childEntry` gilt überall. Jeder Fall prüft den Text, als stünde er in
// der genannten Datei.
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const MESSAGE = /^no-restricted-syntax: entryPath\(\) und absolutePath\(\) nur an den Rändern/

const reports = async (file: string, code: string): Promise<number> =>
  (await findings(file, `${code}\n`)).filter((finding) => MESSAGE.test(finding)).length

const importLine = "import { absolutePath, childEntry, entryPath, ROOT_ENTRY } from '../../shared/brands'"

describe('Marken für Pfade nur an den Rändern', { timeout: 30_000 }, () => {
  it.each([
    'export const spec = entryPath(feature.path, "spec.md")',
    'export const cwd = absolutePath(info.cwd)',
    'export const root = brands.entryPath(config.root)',
    'export const folder = brands.absolutePath(dirname(store.folder))'
  ])('meldet %s mitten im Hauptprozess', async (line) => {
    for (const file of [probe.main, probe.workflow, probe.setup, probe.windows, probe.environment, probe.ipcRoute]) {
      expect([file, await reports(file, `${importLine}\n${line}`)]).toEqual([file, 1])
    }
  })

  it('meldet es auch in shared und in der Oberfläche', async () => {
    const line = `${importLine}\nexport const spec = entryPath(root, 'spec.md')`
    for (const file of [probe.shared, probe.store, probe.composable]) {
      expect([file, await reports(file, line)]).toEqual([file, 1])
    }
  })

  it('lässt die Adapter, das Öffnen der Umgebung und die Ordner der App durch', async () => {
    const lines = `${importLine}\nexport const entry = entryPath(relative)\nexport const path = absolutePath(await realpath(raw))`
    for (const file of [
      probe.filesAdapter,
      probe.claudeDataAdapter,
      probe.electronAdapter,
      'src/main/environment/open-environment.ts',
      'src/main/host/app-files.ts',
      'src/shared/brands.ts'
    ]) {
      expect([file, await reports(file, lines)]).toEqual([file, 0])
    }
  })

  it('lässt childEntry und ROOT_ENTRY überall durch, auch mitten im Hauptprozess', async () => {
    const lines = `${importLine}\nexport const spec = childEntry(feature.path, 'spec.md')\nexport const root = ROOT_ENTRY`
    for (const file of [probe.main, probe.workflow, probe.shared, probe.store]) {
      expect([file, await reports(file, lines)]).toEqual([file, 0])
    }
  })

  it('lässt Tests durch', async () => {
    const line = `${importLine}\nexport const spec = entryPath('.scratch/f/spec.md')`
    for (const file of [probe.mainTest, probe.unitTest, probe.sharedTest, probe.testHelper]) {
      expect([file, await reports(file, line)]).toEqual([file, 0])
    }
  })
})
