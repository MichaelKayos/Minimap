// Der Projektumschalter am Rechner (remote-control/83): was zur Wahl steht und wie ein Projekt vom Handy aufgeht.
import { expect, it, vi } from 'vitest'
import type { RemoteSources } from '@src/main/remote-control'
import { absolutePath } from '@src/shared/brands'
import { shared } from './computer'

const yes = () => true
const order = (project: string) => ({ request: crypto.randomUUID(), project })

/** Nur die Startseite ist offen; `/root` und `/other` waren es zuletzt. */
async function startPage() {
  const recent = [
    { name: 'Root', path: absolutePath('/root') },
    { name: 'Other', path: absolutePath('/other'), missing: undefined as true | undefined }
  ]
  const parts = await shared({
    sources: {
      recentEnvironments: () => recent.map(({ missing, ...rest }) => ({ ...rest, ...(missing && { missing }) }))
    }
  })
  const [a, , other] = parts.windows.splice(0)
  const openProject = vi.fn<RemoteSources['openProject']>(async (path) => {
    parts.windows.push(path === '/other' ? other! : a!)
  })
  parts.sources.openProject = openProject
  return { ...parts, recent, openProject, projects: parts.chat.projects }
}

it('nennt ohne offenes Projekt die zuletzt geöffneten, ohne Pfade', async () => {
  const { projects, chat } = await startPage()
  expect(chat.starts.projects()).toEqual([])
  expect(projects.list()).toEqual([
    { id: expect.any(String), name: 'Root', closed: true },
    { id: expect.any(String), name: 'Other', closed: true }
  ])
  expect(JSON.stringify(projects.list())).not.toContain('/')
})

it('öffnet ein Projekt unter derselben Kennung; danach beginnt darin eine Session', async () => {
  const { projects, chat, openProject } = await startPage()
  const { id } = projects.list()[0]!
  expect(await projects.open(order(id), yes)).toEqual({})
  expect(openProject).toHaveBeenCalledExactlyOnceWith(absolutePath('/root'))
  expect(chat.starts.projects().map((project) => project.id)).toEqual([id])
  expect(projects.list().map(({ name, closed }) => [name, closed])).toEqual([
    ['A', undefined],
    ['Other', true]
  ])
  // Ein offenes öffnet er nicht noch einmal.
  expect(await projects.open(order(id), yes)).toEqual({})
  expect(openProject).toHaveBeenCalledOnce()
})

it('öffnet nichts Unbekanntes und nichts ohne Recht oder nach dem Ende der Freigabe', async () => {
  const { projects, openProject, shares } = await startPage()
  const { id } = projects.list()[0]!
  expect(await projects.open(order(crypto.randomUUID()), yes)).toEqual({ reason: 'missing' })
  expect(await projects.open(order(id), () => false)).toEqual({ reason: 'missing' })
  await shares.change({ enabled: false })
  expect(await projects.open(order(id), yes)).toEqual({ reason: 'missing' })
  expect(projects.list()).toEqual([])
  expect(openProject).not.toHaveBeenCalled()
})

it('sagt, ob der Ordner fehlt oder das Fenster nicht aufging', async () => {
  const { projects, openProject, recent } = await startPage()
  const [root, other] = projects.list()
  openProject.mockRejectedValueOnce(new Error('kein Fenster'))
  expect(await projects.open(order(root!.id), yes)).toEqual({ reason: 'failed' })
  openProject.mockImplementationOnce(async () => void (recent[1]!.missing = true))
  expect(await projects.open(order(other!.id), yes)).toEqual({ reason: 'missing' })
  expect(projects.list().map(({ name }) => name)).toEqual(['Root'])
})
