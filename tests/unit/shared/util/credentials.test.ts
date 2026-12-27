import { describe, expect, it } from 'vitest'
import { hasCredentials, maskCredentials } from '@src/shared/util/credentials'
import { maskText } from '@src/shared/util/mask-secrets'

const KEY_BODY = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASC\nAbCdEf0123456789+/abcdefghijk==\n'
const BEGIN = '-----BEGIN RSA PRIVATE KEY-----'
const END = '-----END RSA PRIVATE KEY-----'

describe('maskCredentials ersetzt nur den geheimen Teil (always-on-agents/29)', () => {
  it.each([
    ['Bearer', 'Authorization: Bearer abc.def-123 abgelehnt', 'Authorization: Bearer *** abgelehnt'],
    ['Basic, klein', 'authorization: basic dXNlcjpwYXNz\nweiter', 'authorization: basic ***\nweiter'],
    ['Bearer in Anführungszeichen', '-H "Authorization: Bearer abc" -v', '-H "Authorization: Bearer ***" -v'],
    ['URL', 'fatal: https://luis:geheim@github.com/a/b.git', 'fatal: https://***@github.com/a/b.git'],
    ['sk-…', `key sk-${'a'.repeat(20)} falsch`, 'key *** falsch'],
    ['gh?_…', 'remote: ghp_abcdefghijklmnopqrstuv ungültig', 'remote: *** ungültig'],
    ['github_pat_…', `remote: github_pat_${'a1B2_'.repeat(16)} ungültig`, 'remote: *** ungültig'],
    ['sk-ant-…', 'key sk-ant-api03-abcDEF123_xyz-45 falsch', 'key *** falsch'],
    ['privater Schlüssel', `vorher\n${BEGIN}\n${KEY_BODY}${END}\nnachher`, 'vorher\n***\nnachher'],
    ['privater Schlüssel ohne Ende', `vorher\n${BEGIN}\n${KEY_BODY}`, 'vorher\n***'],
    ['privater Schlüssel ohne Anfang', `${KEY_BODY}${END}\nnachher`, '***\nnachher']
  ])('%s', (_form, text, masked) => {
    expect(hasCredentials(text) || text.startsWith(KEY_BODY)).toBe(true)
    expect(maskCredentials(text)).toBe(masked)
  })

  it.each([
    ['API_KEY=abc123 npm ci', 'API_KEY=*** npm ci'],
    ['npm_config__authToken=abc', 'npm_config__authToken=***'],
    ['client_secret = abc rest', 'client_secret = *** rest'],
    ['Db.Password= abc', 'Db.Password= ***'],
    ['--token=abc --verbose', '--token=*** --verbose'],
    ['PASSWORD="ein langer \\" Satz" --verbose', 'PASSWORD="***" --verbose'],
    ["$env:MY_SECRET = 'a b' ; npm ci", "$env:MY_SECRET = '***' ; npm ci"],
    ['TOKEN="ohne Ende\nnächste Zeile', 'TOKEN="***\nnächste Zeile'],
    ['PASSWORD=ab"cd ef', 'PASSWORD=*** ef'],
    ['{"cmd":"API_KEY=abc","ok":true}', '{"cmd":"API_KEY=***","ok":true}'],
    ['AUTH_TOKEN=Bearer abc123', 'AUTH_TOKEN=*** ***'],
    [`PRIVATE_KEY="${BEGIN}\n${KEY_BODY}${END}"\nweiter`, 'PRIVATE_KEY="***"\nweiter']
  ])('Zuweisung: %s', (text, masked) => {
    expect(maskCredentials(text)).toBe(masked)
  })

  it.each([
    'tokens: 120',
    'max_tokens=4096 keyboard=de secretary=ja',
    'Unexpected token } in JSON',
    'if (key === undefined || token == null) map(key => 1)',
    'API_KEY=\nnpm ERR! code ELIFECYCLE',
    'API_KEY="" fehlt',
    'https://registry.npmjs.org:443/paket@1.2.3'
  ])('gewöhnliche Diagnose bleibt: %s', (text) => {
    expect(maskCredentials(text)).toBe(text)
  })

  it.each([
    ['{"password": "x", "ok": true}', '{"password": "***", "ok": true}'],
    ['{"api_key":"ein \\" Satz"}', '{"api_key":"***"}'],
    ['password: hunter22', 'password: ***'],
    ["  token: 'a1b2c3d4'", "  token: '***'"],
    ['X-Api-Key: 9f8e7d6c5b', 'X-Api-Key: ***'],
    ['Authorization: 9f8e7d6c5b', 'Authorization: ***']
  ])('Feld: %s', (text, masked) => {
    expect(maskCredentials(text)).toBe(masked)
  })

  it.each([
    'token: expected',
    'SyntaxError: Unexpected token: "}"',
    'unexpected token: src/index1.ts',
    'token: main.ts:12:5',
    'secret: undefined, password: required',
    '{"key": "abc123def", "tokens": 4096}',
    'error: Secret::new(a1b2c3d4)',
    'basic auth failed',
    '    at Token.parse (file:///repo/src/token.ts:12:5)',
    'pathspec .scratch/foo/issues/03-sk-learn-pipeline-einbauen.md not found',
    'branch sk-learn-2-pipelines'
  ])('Meldungen und Namen bleiben: %s', (text) => {
    expect(maskCredentials(text)).toBe(text)
  })

  it.each([
    'invalid bearer token provided',
    'error="invalid bearer token"',
    'Bearer authentication required.',
    'Unexpected token = in JSON at position 3',
    '{"token": null, "ok": true}',
    '{"ok":true,"password":null}',
    '{"secret": false, "token": 4096}',
    'http://localhost:3000?email=a@b.de',
    'http://localhost:3000/a?mail=a@b.de',
    'https://registry.npmjs.org:443/@scope/paket@1.2.3',
    'http://[::1]:3000/@scope/paket',
    'git+ssh://git@github.com:luis/repo.git#user@1',
    'Authorization: token expired'
  ])('kein Geheimnis: %s', (text) => {
    expect(maskCredentials(text)).toBe(text)
  })

  it.each([
    ['AUTH_TOKEN=Bearer geheim', 'AUTH_TOKEN=*** ***'],
    ['"Authorization": "Bearer geheim"', '"Authorization": "***"'],
    ['Bearer geheim', 'Bearer ***'],
    ['bearer abc123 abgelehnt', 'bearer *** abgelehnt'],
    ['Unexpected token = API_KEY=abc in', 'Unexpected token = API_KEY=*** in'],
    ['{"password": "12345678"}', '{"password": "***"}'],
    ['{"token": 12ab34cd}', '{"token": ***'],
    ['{\\"token\\":\\"abcdef123456\\"}', '{\\"token\\":\\"***\\"}'],
    ['{\\"password\\": \\"a\\\\\\"b c\\", \\"ok\\": 1}', '{\\"password\\": \\"***\\", \\"ok\\": 1}'],
    ['Authorization: token abc123def456', 'Authorization: token ***'],
    ['-H "Authorization: token abc123def456" -v', '-H "Authorization: token ***" -v'],
    ['PASSWD=geheim npm ci', 'PASSWD=*** npm ci'],
    ['https://luis:ge/heim@github.com/a/b.git', 'https://***@github.com/a/b.git'],
    ['https://luis:geheim@github.com/a/b@1', 'https://***@github.com/a/b@1'],
    ['primaryKey = true cache-key=abc', 'primaryKey = *** cache-key=***']
  ])('Geheimnis: %s', (text, masked) => {
    expect(maskCredentials(text)).toBe(masked)
    expect(maskCredentials(masked)).toBe(masked)
  })

  it('hasCredentials kennt die neuen Formen nicht und behält sein Urteil', () => {
    for (const text of ['Authorization: token abc123def456', 'PASSWD=geheim', 'https://luis:ge/heim@github.com'])
      expect(hasCredentials(text), text).toBe(false)
    expect(hasCredentials('invalid bearer token provided')).toBe(true)
  })

  it('hasCredentials verweigert Felder und kurze Tokens weiter nicht', () => {
    expect(hasCredentials('{"password": "x"} github_pat_0123456789 sk-0123456789')).toBe(false)
  })

  it('hasCredentials erkennt Zuweisungen weiter nicht', () => {
    expect(hasCredentials('API_KEY=abc PASSWORD="x"')).toBe(false)
  })

  it('ein zweites Maskieren ändert nichts', () => {
    const parts = [
      ...['KEY', 'token', '=', ' = ', '"', "'", '\\', ' ', '\n', ',', 'abc', '***', '@', ':', '://', 'u:p@'],
      ...['Bearer ', 'basic', 'sk-', 'x'.repeat(20), 'ghp_', BEGIN, END],
      ...['password', 'secret: ', '"token": ', ': ', 'a1b2c3', 'github_pat_', 'learn-'],
      ...['/', '?', '3000', 'null', 'unexpected ', 'token ', 'Authorization: ', '\\"', 'PASSWD', 'Bearer abc']
    ]
    // Fester linearer Kongruenzgenerator: dieselben Texte in jedem Lauf.
    let seed = 29
    const next = (limit: number) => (seed = (seed * 48_271) % 2_147_483_647) % limit
    for (let round = 0; round < 20_000; round++) {
      const text = Array.from({ length: 1 + next(12) }, () => parts[next(parts.length)]).join('')
      const once = maskCredentials(text)
      expect(maskCredentials(once), JSON.stringify(text)).toBe(once)
    }
  })

  it.each([
    'a',
    ' ',
    '"',
    'KEY',
    'KEY ',
    'KEY=',
    'KEY="',
    'token: ',
    'token":"',
    'sk-a',
    "KEY='\\",
    'Bearer ',
    'Bearer "',
    'Bearer .',
    'basic .',
    '.',
    '\\',
    '\\\\"',
    'token\\":\\"',
    'Authorization: token ',
    '://a:b/',
    '://a:1?',
    '://a',
    '://a:',
    'sk-',
    '-----BEGIN ',
    `${BEGIN} `,
    '-----END ',
    'A\n',
    'eyJ-',
    'eyJaaaaaaaaaa.',
    'xoxb-',
    'AIza-',
    'AKIA '
  ])('bleibt bei langer Ausgabe schnell: %j', (piece) => {
    const long = piece.repeat(Math.ceil(300_000 / piece.length))
    for (const text of [
      long,
      `KEY=${long}`,
      `KEY="${long}`,
      `Bearer ${long}`,
      `basic ${long}a`,
      `://a:${long}`,
      `${BEGIN}${long}`
    ]) {
      const before = performance.now()
      maskCredentials(text)
      expect(performance.now() - before).toBeLessThan(1_000)
    }
  })
})

/** Zusammengesetzt, damit kein Geheimnis-Scanner die Testwerte für echt hält. */
const AWS = 'AKIA' + 'IOSFODNN7EXAMPLE'
const SLACK = 'xoxb-' + '123456789012-abcDEF'
const GOOGLE = 'AIza' + 'Sy0123456789_abcdefghijklmnopqrstuv'
const JWT = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9P'].join('.')

describe('Schlüssel von AWS, Slack und Google und JWT', () => {
  it.each([
    ['AWS', `key ${AWS} ungültig`, 'key *** ungültig'],
    ['AWS, befristet', `(${AWS.replace('AKIA', 'ASIA')})`, '(***)'],
    ['Slack', `invalid_auth ${SLACK}, Kanal`, 'invalid_auth ***, Kanal'],
    ['Google', `mit ${GOOGLE} gefragt`, 'mit *** gefragt'],
    ['JWT', `jwt "${JWT}" abgelaufen`, 'jwt "***" abgelaufen'],
    ['JWT, abgeschnitten', JWT.slice(0, 40), '***']
  ])('%s', (_form, text, masked) => {
    expect(maskCredentials(text)).toBe(masked)
    expect(maskCredentials(masked)).toBe(masked)
    expect(maskText(text)).toBe(masked.replaceAll('***', '•••'))
    // Aufrufer von `hasCredentials` verweigern weiter nur, was sie bisher verweigerten.
    expect(hasCredentials(text)).toBe(false)
  })

  it.each([
    'commit 4c015db17f0e9a8b7c6d5e4f3a2b1c0d9e8f7a6b',
    'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=',
    'session 4b8bd2e2-ffdc-450c-b141-053dd203c54b beendet',
    '/tmp/YWJjZGVmZ2hpamtsbW5vcA/dist/assets/index-DfG7hJ2k.js',
    'electron 39.2.7-beta.12+build.20261223.eyJ',
    'eyJhbGciOiJIUzI1NiJ9 allein ist nur ein Anfang',
    'AKIAnlage, xoxb- und AIza ohne Schlüssel',
    'com.example.service.internal.VeryLongClassName.methodName'
  ])('bleibt lesbar: %s', (text) => {
    expect(maskCredentials(text)).toBe(text)
    expect(maskText(text)).toBe(text)
  })
})
