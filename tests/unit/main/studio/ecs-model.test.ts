/** Der Port `EcsModel` über dem Modell des Studios (studio-ecs/33): eine Änderung lässt alles andere stehen. */
import { expect, it } from 'vitest'
import { jsonStudio } from '@src/main/adapters/app-data/studio-profile'
import { createEcsModel, productModel } from '@src/main/studio'
import { absolutePath } from '@src/shared/brands'
import { emptyModel, type ProductCommand, type ProductModel } from '@src/shared/studio/product-model'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/projekt')

async function open(model: ProductModel) {
  const files = memoryFiles({})
  const profile = jsonStudio(memoryAppData().appData)
  const studio = (command: ProductCommand) => productModel(files, profile, root)(JSON.stringify(command))
  const saved = await studio({ action: 'save', origin: 'manual', expected: null, model })
  if ('reason' in saved || !saved.expected) throw new Error('Modell fehlt')
  return { ecs: createEcsModel(files, profile), studio, expected: saved.expected }
}

it('ändert nur den Abstand der Kopie; Idee und Grundwert bleiben, das Studio sieht dieselbe Revision', async () => {
  const { ecs, studio, expected } = await open({
    ...emptyModel(),
    idea: 'Anfrage',
    copy: { major: 1, base: 28, gap: 31 }
  })
  const changed = await ecs.setGap(root, { expected, gap: 32 })
  expect(changed).toMatchObject({
    changed: true,
    view: { expected: { revision: 2 }, model: { idea: 'Anfrage', copy: { major: 1, base: 28, gap: 32 } } }
  })
  if ('reason' in changed) throw new Error(changed.reason)
  expect(await studio({ action: 'load' })).toEqual(changed.view)
})

it('eine aktive Kopie bleibt auf ihrer Fassung: Die Änderung aktiviert den neuen Abstand nicht', async () => {
  const { ecs, studio, expected } = await open({ ...emptyModel(), copy: { major: 1, base: 30, gap: 31 } })
  await studio({ action: 'activate', expected })
  await expect(ecs.setGap(root, { expected, gap: 32 })).resolves.toMatchObject({
    view: { active: { gap: 31, revision: 1 }, model: { copy: { gap: 32 } } }
  })
})

it('eine Kopie einer anderen Hauptversion der Regel ändert es nicht', async () => {
  const { ecs, expected } = await open({ ...emptyModel(), copy: { major: 2, base: 30, gap: 31 } })
  await expect(ecs.setGap(root, { expected, gap: 32 })).resolves.toEqual({ reason: 'incompatible' })
  await expect(ecs.read(root)).resolves.toMatchObject({ expected: { revision: 1 } })
})
