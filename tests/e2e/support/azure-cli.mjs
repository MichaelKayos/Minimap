// Die Antworten des Ersatzes für `az` (tests/fakes/azure-cli.mjs) im Testprofil, gelesen von tests/e2e/build/azure-cli.ts.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { e2eRoot } from './harness.mjs'

const home = join(e2eRoot, 'azure-cli')
const json = (value) => ({ stdout: JSON.stringify(value) })

/**
 * Ein Projekt mit diesen Work Items, wie der Dienst sie liefert; die Abfrage nennt nur die offenen. `teams`: der Name des
 * Teams und sein Bereich.
 */
export async function azureProject(name, items, teams = {}) {
  const known = Object.entries(teams).map(([team, area], index) => ({
    ...{ id: `7f0c1a52-93a5-4c7e-8d5e-0b8f7a1c2d3${index}`, name: team, area }
  }))
  const byTeam = (answer) => ({ byTeam: Object.fromEntries(known.map((team) => [team.id, json(answer(team))])) })
  await mkdir(home, { recursive: true })
  const states = [
    { name: 'New', category: 'Proposed' },
    { name: 'Closed', category: 'Completed' }
  ]
  const answers = {
    version: json({ 'azure-cli': '2.85.0', extensions: { 'azure-devops': '1.0.3' } }),
    devops: json({ id: 'a1', name }),
    workItemTypes: json({ value: [{ name: 'User Story', states }] }),
    wiql: json({
      workItems: items.filter(({ fields }) => fields['System.State'] !== 'Closed').map(({ id }) => ({ id }))
    }),
    fields: json({
      value: ['System.Title', 'System.Description', 'Microsoft.VSTS.TCM.ReproSteps'].map((referenceName) => ({
        referenceName
      }))
    }),
    workItemsBatch: { items },
    teams: json(known.map(({ id, name }) => ({ id, name }))),
    teamfieldvalues: byTeam(({ area }) => ({
      field: { referenceName: 'System.AreaPath' },
      values: [{ value: area, includeChildren: false }]
    })),
    teamsettings: byTeam(() => ({ backlogIteration: { path: '' } }))
  }
  await writeFile(join(home, 'az.json'), JSON.stringify(answers))
}

/** Der Aufruf `name` antwortet ab jetzt nicht mehr und endet nur, wenn Minimap ihn beendet; `azureProject` hebt das auf. */
export async function azureHangs(name) {
  const answers = JSON.parse(await readFile(join(home, 'az.json'), 'utf8'))
  await rm(join(home, 'child.pid'), { force: true })
  await writeFile(join(home, 'az.json'), JSON.stringify({ ...answers, [name]: { hang: true } }))
}

/** Läuft das Kind eines Aufrufs, der nicht antwortet? */
export async function azureRuns() {
  const pid = await readFile(join(home, 'child.pid'), 'utf8').catch(() => '')
  if (!pid) return false
  try {
    return process.kill(Number(pid), 0)
  } catch {
    return false
  }
}

/** Die Argumente jedes Aufrufs, in der Reihenfolge. */
export async function azureCalls() {
  const lines = await readFile(join(home, 'calls.jsonl'), 'utf8')
  return lines
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line).args)
}

/** Danach gilt `az` wieder als nicht installiert. */
export const removeAzure = () => rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
