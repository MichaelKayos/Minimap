import { describe, expect, it } from 'vitest'
import { azureOrigin } from '@src/shared/azure-devops/origin'

const app = { organization: 'nordlicht', project: 'Übersicht Süd', repository: 'app' }

describe('Vorschlag aus origin (azure-devops/02)', () => {
  it.each([
    'https://dev.azure.com/nordlicht/%C3%9Cbersicht%20S%C3%BCd/_git/app',
    'https://nordlicht@dev.azure.com/nordlicht/%C3%9Cbersicht%20S%C3%BCd/_git/app',
    'https://jemand:geheim@dev.azure.com/nordlicht/%C3%9Cbersicht%20S%C3%BCd/_git/app/',
    'https://nordlicht.visualstudio.com/%C3%9Cbersicht%20S%C3%BCd/_git/app',
    'https://nordlicht.visualstudio.com/DefaultCollection/%C3%9Cbersicht%20S%C3%BCd/_git/app',
    'git@ssh.dev.azure.com:v3/nordlicht/%C3%9Cbersicht%20S%C3%BCd/app',
    'ssh://git@ssh.dev.azure.com/v3/nordlicht/%C3%9Cbersicht%20S%C3%BCd/app',
    'ssh://git@ssh.dev.azure.com:22/v3/nordlicht/%C3%9Cbersicht%20S%C3%BCd/app',
    'nordlicht@vs-ssh.visualstudio.com:v3/nordlicht/%C3%9Cbersicht%20S%C3%BCd/app'
  ])('liest Name, Projekt und Repository aus %s', (url) => {
    expect(azureOrigin(url)).toEqual(app)
  })

  it.each(['https://dev.azure.com/nordlicht/_git/app', 'https://nordlicht.visualstudio.com/_git/app'])(
    'liest die Kurzform %s: das Projekt heißt wie das Repository',
    (url) => {
      expect(azureOrigin(url)).toEqual({ organization: 'nordlicht', project: 'app', repository: 'app' })
    }
  )

  it.each([
    undefined,
    '',
    'https://github.com/nordlicht/app.git',
    'https://evil.example/nordlicht/app/_git/app',
    'https://dev.azure.com.evil.example/nordlicht/app/_git/app',
    'https://dev.azure.com@evil.example/nordlicht/app/_git/app',
    'https://dev.azure.com:8443/nordlicht/app/_git/app',
    'http://dev.azure.com/nordlicht/app/_git/app',
    'https://a.b.visualstudio.com/app/_git/app',
    'https://dev.azure.com/nordlicht/%40C%3A%2Fgeheim.txt/_git/app',
    'https://dev.azure.com/evil.example/app/_git/app',
    'https://dev.azure.com/nordlicht/a%2Fb/_git/app',
    'https://dev.azure.com/nordlicht/%E0%A4%A/_git/app',
    'https://dev.azure.com/nordlicht/app',
    'https://dev.azure.com/nordlicht/app/_git/app/pullrequest/1',
    'git@evil.example:v3/nordlicht/app/app',
    'git@ssh.dev.azure.com:v3/nordlicht/@geheim/app',
    'https://dev.azure.com/nordlicht/app/_git/%40geheim.txt',
    'https://dev.azure.com/nordlicht/app/_git/a%2Fb',
    'https://dev.azure.com/nordlicht/app/_git/a%0Ab',
    '../lokal'
  ])('schlägt aus %j nichts vor', (url) => {
    expect(azureOrigin(url)).toBeUndefined()
  })
})
