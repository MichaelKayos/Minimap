import { readFile, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createWorkflowLibrary } from '@src/main/workflows'
import { buildPlan } from '@src/main/workflows/policy/plan'
import { permitsSessionReuse, promptLevel } from '@src/shared/workflows/effects'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { absolutePath } from '@src/shared/brands'
import { readBpmn, writeBpmn } from '@src/shared/workflows/bpmn'
import { validateWorkflow } from '@src/shared/workflows/validation'

// Die Workflows dieses Repos unter .minimap/workflows/, gelesen wie die Bibliothek im Editor.
async function projectLibrary() {
  const root = await realpath(fileURLToPath(new URL('../../../../', import.meta.url)))
  const library = createWorkflowLibrary(environmentFiles, absolutePath(root))
  const listing = await library.list()
  if ('reason' in listing) throw new Error(listing.reason)
  return { listing, library }
}

describe('Projekt-Workflows', () => {
  it('liest jede Datei ohne Problem in die Bibliothek', async () => {
    const { listing } = await projectLibrary()
    expect(listing.problems).toEqual([])
  })

  it('Projekt-Workflow Autopilot besteht die Modellprüfung', async () => {
    const { listing, library } = await projectLibrary()
    expect(listing.items.find((item) => item.id === 'autopilot')).toMatchObject({
      file: 'autopilot.bpmn',
      name: 'Autopilot: Ticket umsetzen',
      version: undefined,
      archived: false
    })
    const doc = await library.open({ file: 'autopilot.bpmn' })
    if ('reason' in doc) throw new Error(doc.reason)
    expect(validateWorkflow(doc.definition).findings).toEqual([])
    const written = writeBpmn(doc.definition)
    if ('reason' in written) throw new Error(written.reason)
    expect(readBpmn(written.text)).toMatchObject({ definition: doc.definition })
  })

  it('Autopilot verlangt für jeden Auftrag nur Rechte, die die App vergibt', async () => {
    const { library } = await projectLibrary()
    const doc = await library.open({ file: 'autopilot.bpmn' })
    if ('reason' in doc) throw new Error(doc.reason)
    // Dieselbe Regel wie `localAuthority` in src/main/app/workflow-actors.ts.
    const plan = buildPlan(absolutePath('/a'), { ...doc.definition, version: '1' }, 'f', ({ node, effect }) => ({
      allowed: true,
      connected: effect.right !== 'prompt' || effect.target === 'new' || permitsSessionReuse(node, effect),
      level: effect.right === 'prompt' ? promptLevel(node, effect) : 'full'
    }))
    expect(plan).toHaveProperty('plan')
  })

  it('Autopilot verzweigt nach rotem oder grünem Check und lässt Urteil und Schließen dem Team', async () => {
    const { library } = await projectLibrary()
    const doc = await library.open({ file: 'autopilot.bpmn' })
    if ('reason' in doc) throw new Error(doc.reason)
    const { nodes, flows } = doc.definition
    const skills = nodes.flatMap((n) => (typeof n.settings?.['skill'] === 'string' ? [n.settings['skill']] : []))
    expect(skills).toEqual(['ready-for-orchestrator', 'implement-ticket'])
    expect(nodes.filter((n) => n.kind === 'human').map((n) => n.name)).toEqual([
      'Review-Urteil abgeben',
      'Ticket schließen'
    ])
    expect(flows.filter((f) => f.sourceId === 'checkGate').map((f) => [f.name, f.condition])).toEqual([
      ['grün', 'polish.checkGreen == true'],
      ['rot', undefined]
    ])
  })

  it('Wertstrom liegt mit allen Phasen startbar vor, Fassung für Fassung gleich dem Entwurf', async () => {
    const { listing, library } = await projectLibrary()
    const items = listing.items.filter((item) => item.id.startsWith('wertstrom'))
    const drafts = items.filter((item) => !item.version)
    expect(drafts).toHaveLength(8)
    // Prüft auch die Bindung an jede Phase: Datei, Fassung und Prüfsumme.
    expect(await library.version({ id: 'wertstrom', version: '1.0.0' })).toHaveProperty('definition')
    // Version und gebundene Dateien setzt das Veröffentlichen selbst, alles andere muss gleich sein.
    const content = async (file: string | undefined) => {
      const doc = readBpmn(await readFile(join('.minimap', 'workflows', file ?? ''), 'utf8'))
      if ('reason' in doc) throw new Error(`${file}: ${doc.reason}`)
      const nodes = doc.definition.nodes.map((node) => ({
        ...node,
        settings: { ...node.settings, calledFile: undefined }
      }))
      return { nodes, flows: doc.definition.flows }
    }
    for (const { id, file } of drafts) {
      const published = items.find((item) => item.id === id && item.version === '1.0.0')
      expect(await content(published?.file), id).toEqual(await content(file))
    }
  })
})
