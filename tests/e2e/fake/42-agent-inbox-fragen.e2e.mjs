import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, test } from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import { project } from './support/shared.mjs'

const thread = '62141677-1c9a-4203-8f5c-f945d169af2d'
const ids = [
  'f5163bae-6909-43bd-bcd1-b8d667981722',
  'a5163bae-6909-43bd-bcd1-b8d667981722',
  'b5163bae-6909-43bd-bcd1-b8d667981722'
]
const folder = join(project, '.minimap', 'chats', thread)
const profiles = ['inbox-question-author', 'inbox-question-reviewer']
const agentFolder = join(project, '.minimap', 'agents')
const article = (id) => find(`[data-inbox-message="${id}"]`)

async function fixture() {
  await mkdir(folder, { recursive: true })
  await mkdir(agentFolder, { recursive: true })
  await writeFile(
    join(folder, 'thread.md'),
    `---
schema_version: 1
id: ${thread}
title: Offene Inbox-Probe
created_at: 2026-12-11T10:01:00Z
created_by: agent:inbox-question-author
participants: [human:owner, agent:inbox-question-author, agent:inbox-question-reviewer]
---
`
  )
  for (const id of profiles)
    await writeFile(
      join(agentFolder, id + '.md'),
      `---
schema_version: 1
id: ${id}
name: ${id}
activation: manual
allowed_targets: [human:owner]
---
`
    )
  for (const [index, id] of ids.entries())
    await writeFile(
      join(folder, id + '.md'),
      `---
schema_version: 1
id: ${id}
thread_id: ${thread}
created_at: 2026-12-11T10:0${index + 2}:00Z
from: agent:inbox-question-author
to: [human:owner]
kind: decision_request
correlation_id: ${id}
expects_response: true
question:
  reason: Der Test wartet
  impact: Die Probe endet
  options: [Zustimmen, Ablehnen]
---
Frage Nummer ${index + 1}
`
    )
}

nordlicht(({ openProject }) => {
  test('beantwortet eine Frage, gibt eine weiter und erledigt eine mit Grund', async () => {
    await fixture()
    try {
      await openProject()
      await find('button*=Offene Inbox-Probe', find('.inbox-attention-links')).first().click()
      const [answer, forward, dismiss] = ids
      await expect(article(answer).locator('.inbox-question')).toBeVisible()
      await expect(article(answer).getByRole('button', { name: 'Entscheiden' })).toBeDisabled()
      await article(answer).getByRole('radio', { name: 'Zustimmen' }).check()
      await article(answer).getByRole('button', { name: 'Entscheiden' }).click()
      await expect(article(answer).locator('.inbox-question')).not.toBeAttached()
      await article(forward).getByRole('button', { name: 'Weitergeben …' }).click()
      await find('button=Weitergeben', find('.question-action-dialog')).click()
      await expect(article(forward).locator('.inbox-question')).not.toBeAttached()
      await article(dismiss).getByRole('button', { name: 'Erledigen …' }).click()
      await expect(find('button=Erledigen', find('.question-action-dialog'))).toBeDisabled()
      await find('.question-action-dialog textarea').fill('Separat geklärt')
      await find('button=Erledigen', find('.question-action-dialog')).click()
      await expect(article(dismiss).locator('.inbox-question')).not.toBeAttached()
      await expect(find('.timeline*=Separat geklärt')).toBeVisible()
    } finally {
      await rm(folder, { recursive: true, force: true })
      await Promise.all(profiles.map((id) => rm(join(agentFolder, id + '.md'), { force: true })))
    }
  })
})
