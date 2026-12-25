import { expect, it } from 'vitest'
import WhiteboardPreview from '@src/renderer/src/components/whiteboards/WhiteboardPreview.vue'
import { boardPreview } from '@src/renderer/src/whiteboards/board-preview'
import { mountWithApp } from '@tests/unit/mount'

const text = (doc: object) => ({ kind: 'text', text: JSON.stringify(doc), hash: 'h' }) as const
const node = (id: string, x: number) => ({ id, type: 'text', text: 'Idee', x, y: 0, width: 200, height: 100 })

it('zeigt Knoten mit Text, Kanten und darüber die Striche', () => {
  const strokes = [{ id: 's', tool: 'pen', points: [0, 0, 50, 50], color: '#ff747d', width: 4 }]
  const preview = boardPreview(
    text({
      nodes: [node('a', 0), node('b', 300)],
      edges: [{ id: 'e', fromNode: 'a', toNode: 'b' }],
      metadata: { minimap: { version: 1, strokes } }
    })
  )
  const { wrapper } = mountWithApp(WhiteboardPreview, { props: { preview } })
  expect(wrapper.findAll('.box text').map((one) => one.text())).toEqual(['Idee', 'Idee'])
  expect(wrapper.findAll('.lines line')).toHaveLength(1)
  expect(wrapper.get('svg > g:last-child path').attributes('stroke')).toBe('#ff747d')
})

it('nennt den Grund, wenn sich das Board nicht lesen lässt; ohne Vorschau bleibt das Papier leer', async () => {
  const { wrapper } = mountWithApp(WhiteboardPreview, { props: { preview: boardPreview({ kind: 'tooLarge' }) } })
  expect(wrapper.get('.problem').text()).not.toBe('')
  await wrapper.setProps({ preview: undefined })
  expect(wrapper.get('svg').element.children).toHaveLength(0)
})
