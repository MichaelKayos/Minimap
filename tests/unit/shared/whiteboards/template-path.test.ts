import { describe, expect, it } from 'vitest'
import { inTemplateFolder, newTemplatePath, templateNameTaken } from '@src/shared/whiteboards/template-path'

describe('Ort einer Vorlage', () => {
  it('liegt je Bereich im eigenen Ordner der Vorlagen', () => {
    expect(newTemplatePath('project', ' Retro ')).toBe('.minimap/whiteboards/templates/Retro.canvas')
    expect(newTemplatePath('personal', 'Retro')).toBe('templates/Retro.canvas')
  })

  it('weist leere und unter Windows ungültige Namen ab', () => {
    expect(newTemplatePath('project', '  ')).toBeUndefined()
    expect(newTemplatePath('project', 'a/b')).toBeUndefined()
    expect(newTemplatePath('project', 'con')).toBeUndefined()
  })

  it('erkennt Dateien im Ordner der Vorlagen ohne Unterschied der Schreibweise', () => {
    expect(inTemplateFolder('project', '.minimap/whiteboards/Templates/x.canvas')).toBe(true)
    expect(inTemplateFolder('project', '.minimap/whiteboards/x.canvas')).toBe(false)
    expect(inTemplateFolder('personal', 'templates/x.canvas')).toBe(true)
    expect(inTemplateFolder('personal', 'templatesx.canvas')).toBe(false)
  })

  it('vergleicht Namen ohne Groß- und Kleinschreibung, ohne die eigene Vorlage', () => {
    const templates = [{ id: 'a', name: 'Retro' }]
    expect(templateNameTaken(templates, ' retro ')).toBe(true)
    expect(templateNameTaken(templates, 'retro', 'a')).toBe(false)
  })
})
