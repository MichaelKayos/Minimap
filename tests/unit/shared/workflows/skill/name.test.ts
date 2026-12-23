import { describe, expect, it } from 'vitest'
import { alternateSkillName, isSkillName, skillName } from '@src/shared/workflows/skill/name'

describe('skillName', () => {
  it.each([
    ['Projekt aufsetzen', 'projekt-aufsetzen'],
    ['Größe & Übung', 'groesse-uebung'],
    ['ÄRGER, Öl und Über', 'aerger-oel-und-ueber'],
    ['Straße', 'strasse'],
    ['Café crème brûlée', 'cafe-creme-brulee'],
    ['u\u0308ber zerlegt', 'ueber-zerlegt'],
    ['  --a__b--  ', 'a-b'],
    ['Review: PR #12 (schnell)', 'review-pr-12-schnell']
  ])('leitet %j zu %j ab', (name, expected) => {
    expect(skillName(name, 'wf')).toBe(expected)
    expect(isSkillName(expected)).toBe(true)
  })

  it('kürzt auf 64 Zeichen und lässt kein - am Ende stehen', () => {
    expect(skillName('a'.repeat(70), 'wf')).toBe('a'.repeat(64))
    expect(skillName('a'.repeat(63) + ' b', 'wf')).toBe('a'.repeat(63))
  })

  it('nimmt bei einem Namen nur aus Sonderzeichen die ID', () => {
    expect(skillName('!!! ***', 'Setup_42')).toBe('setup-42')
  })

  it('nimmt einen festen Namen mit Prüfsumme, wenn auch die ID nichts hergibt', () => {
    const name = skillName('***', '§§§')
    expect(name).toMatch(/^workflow-[0-9a-f]{8}$/)
    expect(skillName('***', '§§§')).toBe(name)
    expect(skillName('***', '%%%')).not.toBe(name)
  })

  it.each(['', '-a', 'a-', 'a--b', 'A', 'a_b', 'ä', 'a'.repeat(65)])('%j ist kein gültiger Name', (name) => {
    expect(isSkillName(name)).toBe(false)
  })
})

describe('alternateSkillName', () => {
  it('hängt acht Hexziffern der ID an, gleich für dieselbe ID, verschieden für eine andere', () => {
    const name = alternateSkillName('review', 'wf-b')
    expect(name).toMatch(/^review-[0-9a-f]{8}$/)
    expect(alternateSkillName('review', 'wf-b')).toBe(name)
    expect(alternateSkillName('review', 'wf-c')).not.toBe(name)
  })

  it('bleibt bei einem langen Namen ein gültiger Name mit höchstens 64 Zeichen', () => {
    const name = alternateSkillName('a'.repeat(54) + '-bc', 'wf')
    expect(name).toHaveLength(63)
    expect(isSkillName(name)).toBe(true)
    expect(isSkillName(alternateSkillName('a'.repeat(64), 'wf'))).toBe(true)
  })
})
