import { describe, expect, it } from 'vitest'
import { AZ_ENVIRONMENT, azEnvironment, azProgram } from '@src/main/adapters/azure-cli/program'

const all = () => true

describe('Wo az liegt (azure-devops/02)', () => {
  it('Windows: Python direkt mit UTF-8, ohne az.cmd und ohne Shell', () => {
    expect(azProgram('win32', { ProgramFiles: 'C:\\Program Files' }, 'C:\\Users\\demo', all)).toEqual({
      file: 'C:\\Program Files\\Microsoft SDKs\\Azure\\CLI2\\python.exe',
      before: ['-X', 'utf8', '-IBm', 'azure.cli']
    })
  })

  it('Windows: findet auch die Installation unter „Program Files (x86)“', () => {
    const env = { ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)' }
    expect(azProgram('win32', env, 'C:\\Users\\demo', (path) => path.includes('(x86)'))?.file).toBe(
      'C:\\Program Files (x86)\\Microsoft SDKs\\Azure\\CLI2\\python.exe'
    )
  })

  it.each(['darwin', 'linux'] as const)('%s: nur feste Orte, in ihrer Folge', (system) => {
    const asked: string[] = []
    const none = (path: string): boolean => (asked.push(path), false)
    expect(azProgram(system, { PATH: '/projekt/bin' }, '/home/demo', none)).toBeUndefined()
    expect(asked).toEqual(['/opt/homebrew/bin/az', '/usr/local/bin/az', '/usr/bin/az', '/home/demo/bin/az'])
    expect(azProgram(system, {}, '/home/demo', all)).toEqual({ file: '/opt/homebrew/bin/az', before: [] })
  })

  it('ein relativer oder fremder Programmordner zählt nicht', () => {
    expect(azProgram('win32', { ProgramFiles: '.\\projekt' }, 'C:\\Users\\demo', all)).toBeUndefined()
    expect(azProgram('win32', { ProgramFiles: '\\\\server\\share' }, 'C:\\Users\\demo', all)).toBeUndefined()
  })
})

describe('Umgebung von az (azure-devops/02)', () => {
  it('gibt nur die aufgezählten Variablen weiter, dazu die festen', () => {
    const listed = Object.fromEntries(AZ_ENVIRONMENT.map((name) => [name, `wert-${name}`]))
    const env = azEnvironment({
      ...listed,
      GITHUB_TOKEN: 'geheim',
      MINIMAP_MCP_TOKEN: 'geheim',
      PYTHONPATH: '/projekt',
      AZURE_EXTENSION_USE_DYNAMIC_INSTALL: 'yes_without_prompt',
      AZURE_CORE_COLLECT_TELEMETRY: 'yes'
    })
    expect(env).toEqual({
      ...listed,
      AZURE_EXTENSION_USE_DYNAMIC_INSTALL: 'no',
      AZURE_CORE_COLLECT_TELEMETRY: 'no',
      AZURE_CORE_ONLY_SHOW_ERRORS: 'yes',
      AZURE_CORE_NO_COLOR: 'yes',
      AZURE_CORE_SURVEY_MESSAGE: 'no'
    })
  })

  it('lässt weg, was nicht gesetzt ist', () => {
    expect(azEnvironment({})).not.toHaveProperty('AZURE_DEVOPS_EXT_PAT')
  })
})
