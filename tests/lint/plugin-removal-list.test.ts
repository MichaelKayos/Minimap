// Die Liste der eigenen Dateien je Kern-Erweiterung (scripts/quality/plugin-removal.json, erweiterungen/22) bleibt
// ehrlich: ein Eintrag je Erweiterung aus `corePlugins`, jede Datei ihrer drei Ordner darin, jedes Muster trifft,
// keine Datei gehört zwei Erweiterungen, Listen und Host gehören keiner. Die Probe „Entfernen“ liest sie
// (scripts/lib/plugin-removal-run.mjs).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import { PLUGIN_LISTS } from '../../scripts/lib/plugin-removal-ids.mjs'
import { matchFiles, ownFiles, readRemovalList, type RemovalList } from '../../scripts/lib/plugin-removal.mjs'

const root = '.'
const read = readRemovalList(readFileSync('scripts/quality/plugin-removal.json', 'utf8'))
const list: RemovalList = 'list' in read ? read.list : {}
const ids = corePlugins.map(({ id }) => id)
const PART_FOLDERS = ['src/shared/plugins', 'src/main/ipc/plugins', 'src/renderer/src/plugins']
const owned = new Map(Object.entries(list).map(([id, entry]) => [id, ownFiles(root, entry)]))

describe('Liste der eigenen Dateien (Probe „Entfernen“, erweiterungen/22)', () => {
  it('passt zum Schema und hat genau die IDs aus corePlugins, in ihrer Folge', () => {
    expect(read).not.toHaveProperty('reason')
    expect(Object.keys(list)).toEqual(ids)
  })

  it('deckt jede Datei in den drei Ordnern jeder Erweiterung ab', () => {
    for (const id of ids)
      for (const folder of PART_FOLDERS) {
        const files = matchFiles(root, [`${folder}/${id}/**`])
        expect(files.length, `${folder}/${id}`).toBeGreaterThan(0)
        expect(
          files.filter((file) => !owned.get(id)?.includes(file)),
          id
        ).toEqual([])
      }
  })

  it('jedes Muster trifft mindestens eine Datei', () => {
    for (const [id, { files }] of Object.entries(list))
      for (const pattern of files) expect(matchFiles(root, [pattern]), `${id}: ${pattern}`).not.toEqual([])
  })

  it('eine Ausnahme ohne followUp trifft eine Datei, die ein Muster aus files trifft', () => {
    for (const [id, { files, except }] of Object.entries(list)) {
      const matched = matchFiles(root, files)
      for (const { pattern } of except.filter(({ followUp }) => followUp === undefined))
        expect(
          matchFiles(root, [pattern]).filter((file) => matched.includes(file)),
          `${id}: ${pattern}`
        ).not.toEqual([])
    }
  })

  it('eine Ausnahme mit followUp trifft eine fremde Datei außerhalb von src/ und nennt ein Ticket, das es gibt', () => {
    const issues = readdirSync('.scratch/erweiterungen/issues')
    for (const [id, { files, except }] of Object.entries(list)) {
      const matched = matchFiles(root, files)
      for (const { pattern, followUp } of except.filter(({ followUp }) => followUp !== undefined)) {
        const hits = matchFiles(root, [pattern])
        expect(hits, `${id}: ${pattern}`).not.toEqual([])
        expect(
          hits.filter((file) => file.startsWith('src/') || matched.includes(file)),
          `${id}: ${pattern}`
        ).toEqual([])
        expect(
          issues.some((name) => name.startsWith(`${followUp}-`)),
          `${id}: Ticket ${followUp}`
        ).toBe(true)
      }
    }
  })

  it('keine Datei gehört zwei Erweiterungen', () => {
    const owner = new Map<string, string>()
    const twice: string[] = []
    for (const [id, files] of owned)
      for (const file of files) {
        if (owner.has(file)) twice.push(`${file}: ${owner.get(file)} und ${id}`)
        owner.set(file, id)
      }
    expect(twice).toEqual([])
  })

  it('die drei Listen und der Host gehören keiner Erweiterung', () => {
    const hosts = PART_FOLDERS.flatMap((folder) =>
      readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
        entry.isFile() ? [`${folder}/${entry.name}`] : []
      )
    )
    expect(hosts).toEqual(expect.arrayContaining(PLUGIN_LISTS))
    for (const [id, files] of owned)
      expect(
        files.filter((file) => hosts.includes(file)),
        id
      ).toEqual([])
    expect(existsSync('scripts/quality/plugin-removal.json')).toBe(true)
  })
})
