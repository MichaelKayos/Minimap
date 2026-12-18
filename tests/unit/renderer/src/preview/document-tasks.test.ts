import { it, expect } from 'vitest'
import { applyTask, taskOffset } from '@src/renderer/src/preview/document-tasks'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'

it('ändert unter CRLF nur das Zeichen der gewählten Aufgabe und verweigert einen unpassenden Stand', async () => {
  const source = '> 1. [X] Aufgabe\r\n> 2. [ ] Aufgabe\r\n'
  const { blocks } = await renderMarkdownFile(source, 'de')
  const offset = taskOffset(source, blocks[0]!)!
  const changed = applyTask(source, { offset, from: 'X', to: ' ' })!
  expect(changed).toBe(source.replace('[X]', '[ ]'))
  expect(applyTask(changed, { offset, from: ' ', to: 'X' })).toBe(source)
  expect(applyTask(changed, { offset, from: 'X', to: ' ' })).toBeUndefined()
})
