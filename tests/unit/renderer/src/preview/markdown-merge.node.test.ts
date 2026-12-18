import { describe, it, expect } from 'vitest'
import { mergeMarkdown } from '@src/renderer/src/preview/markdown-merge'

describe('Drei-Wege-Vergleich', () => {
  it('kombiniert getrennte Zeilen und gleichzeitige Ergänzungen an verschiedenen Enden', () => {
    expect(mergeMarkdown('A\nB\nC', 'A1\nB\nC', 'A\nB\nC1')).toEqual({ text: 'A1\nB\nC1', conflicts: 0 })
    expect(mergeMarkdown('A\nB', 'Start\nA\nB', 'A\nB\nEnde')).toEqual({ text: 'Start\nA\nB\nEnde', conflicts: 0 })
  })
  it('übernimmt gleiche Änderungen nur einmal und kennzeichnet konkurrierende Einfügungen', () => {
    expect(mergeMarkdown('A\nB', 'A\nNeu\nB', 'A\nNeu\nB')).toEqual({ text: 'A\nNeu\nB', conflicts: 0 })
    expect(mergeMarkdown('A\nB', 'A\nNeu\nB', 'A\nAnders\nB')).toEqual({ text: 'A\nNeu\nB', conflicts: 1 })
  })
  it('bewahrt bei Überschneidung den Entwurf und übernimmt entfernte unabhängige Änderungen', () => {
    expect(mergeMarkdown('A\nB\nC', 'Meins\nB\nC', 'Anders\nB\nNeu')).toEqual({ text: 'Meins\nB\nNeu', conflicts: 1 })
    expect(mergeMarkdown('A\nB\nC', 'A\nC', 'A\nNeu\nC')).toEqual({ text: 'A\nC', conflicts: 1 })
    expect(mergeMarkdown(undefined, 'Mein Text', 'Fremd')).toEqual({ text: 'Mein Text', conflicts: 1 })
  })
})
