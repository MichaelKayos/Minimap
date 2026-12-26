import { expect, it } from 'vitest'
import { askedQuestion } from '@src/renderer/src/phone/pulls/asked-question'

it.each([
  ['Welches Format?\n- CSV\n- JSON (Empfohlen)', 'Welches Format?', ['CSV', 'JSON (Empfohlen)']],
  ['Welches?\nZur Wahl:\n1. CSV\n2) JSON', 'Welches?\nZur Wahl:', ['CSV', 'JSON']],
  ['Welcher Name?', 'Welcher Name?', []],
  ['Fertig?\n- eins', 'Fertig?\n- eins', []],
  ['- CSV\n- JSON', '- CSV\n- JSON', []],
  ['Was?\n- CSV\n- JSON\nBitte bald.', 'Was?\n- CSV\n- JSON\nBitte bald.', []]
])('liest Frage und Antworten aus „%s“', (text, subject, choices) => {
  expect(askedQuestion(text)).toEqual({ kind: 'question', subject, choices })
})
