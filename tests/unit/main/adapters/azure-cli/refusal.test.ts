import { expect, it } from 'vitest'
import { refusalOf, writeRefusalOf } from '@src/main/adapters/azure-cli/refusal'

it.each([
  ['TF200016: The following project does not exist: Nordlicht.', 'not-found-or-denied'],
  [
    'VS800075: The project with id … does not exist, or you do not have permission to access it.',
    'not-found-or-denied'
  ],
  ['ERROR: TF401180: The requested pull request was not found.', 'not-found-or-denied'],
  ['Operation returned a 404 status code.', 'not-found-or-denied'],
  ['Operation returned a 403 status code.', 'not-found-or-denied'],
  [
    'Before you can run Azure DevOps commands, you need to run the login command(az login if using AAD/MSA identity else az devops login if using PAT token) to setup credentials.',
    'signed-out'
  ],
  ['The requested resource requires user authentication: https://dev.azure.com/nordlicht/_apis', 'signed-out'],
  ['Operation returned a 401 status code.', 'signed-out'],
  ['AADSTS700082: The refresh token has expired due to inactivity.', 'signed-out'],
  ["ERROR: 'devops' is misspelled or not recognized by the system.", 'extension-missing'],
  ['The command requires the extension azure-devops.', 'extension-missing'],
  ['Operation returned a 503 status code.', 'unavailable'],
  ['Port 4010 ist belegt', 'unavailable'],
  ['', 'unavailable']
])('aus dem Fehlertext „%s“ wird %s (azure-devops/02)', (text, reason) => {
  expect(refusalOf(text)).toBe(reason)
})

it.each([
  ['ERROR: Unauthorized', 'signed-out'],
  ['ERROR: Forbidden\r\n', 'not-found-or-denied'],
  ['ERROR: Not Found\nweitere Zeile', 'not-found-or-denied'],
  ['ERROR: Conflict({"message":"x"})', 'unavailable'],
  ['ERROR: Please run az login', 'signed-out'],
  ['ERROR: Request Timeout', 'maybe-written'],
  ['ERROR: Internal Server Error', 'maybe-written'],
  ['ERROR: Bad Gateway(az login)', 'maybe-written'],
  ['ERROR: Unauthorized access to the proxy', 'maybe-written'],
  ['', 'maybe-written']
])('beim Schreiben wird aus „%s“ %s, auch ohne Body (azure-devops/10)', (text, reason) => {
  expect(writeRefusalOf(text)).toBe(reason)
})
