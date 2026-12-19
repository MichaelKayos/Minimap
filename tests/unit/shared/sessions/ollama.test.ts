import { expect, it } from 'vitest'
import { ollamaContextOf, ollamaModelOf } from '@src/shared/sessions/ollama'
import { settingDefaults } from '@src/shared/settings'

it('Kontext je Modell (G7): ohne eigene Einstellung 8192', () => {
  const contexts = { 'qwen3:1.7b': 16384 }
  expect(ollamaContextOf(contexts, 'qwen3:1.7b')).toBe(16384)
  expect(ollamaContextOf(contexts, 'llama3.2:1b')).toBe(8192)
  expect(ollamaContextOf({}, 'constructor')).toBe(8192)
})

it('Standardmodell (G23): die Wahl für diesen Ordner vor der für alle Ordner', () => {
  const values = { ...settingDefaults(), ollamaModel: 'qwen3:1.7b', ollamaFolderModels: { '/a': 'llama3.2:1b' } }
  expect(ollamaModelOf(values, '/a')).toBe('llama3.2:1b')
  expect(ollamaModelOf(values, '/b')).toBe('qwen3:1.7b')
  expect(ollamaModelOf(values, undefined)).toBe('qwen3:1.7b')
  expect(ollamaModelOf(settingDefaults(), '/a')).toBeNull()
})
