import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { mkdir, readFile, readdir, rm, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { workflow } from '@src/shared/contract/workflow'
import { normalizeConfig } from '@src/shared/workflow/config'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createAppData } from '@src/main/adapters/app-data'
import type { BoardConfig } from '@src/main/ports/board-config'
import { saveWorkflowConfig, workflowDefaults } from '@src/main/workflow/config-store'
import { readRepoConfig, workflowConfigState, writeRepoConfig } from '@src/main/workflow/repo-config'
import { repoConfigText } from '@src/shared/workflow/repo-config'
import { failingAppData } from '@tests/fakes/app-data'
import { config, counter, environment, put, temp, useWorkflowEnvironment } from './workflow.testutil'

useWorkflowEnvironment()

describe('Konfiguration im Repository (workflow-board/41)', () => {
  const local = (): BoardConfig => jsonBoardConfig(createAppData((name) => join(temp, `local-${counter}`, name)))

  it('gilt ohne Datei unverändert lokal', async () => {
    saveWorkflowConfig(local(), environment, { ...config, root: 'docs' }, 'de')
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      config: { root: 'docs' }
    })
    expect((await workflowConfigState(local(), environmentFiles, environment, 'de')).hash).toBeUndefined()
  })

  it.each(['io', 'corrupt', 'unsupported-version'] as const)(
    'gilt mit unlesbarer lokaler Datei (%s) die Vorgabe, statt zu scheitern (daten-und-persistenz/03)',
    async (read) => {
      const unreadable = jsonBoardConfig(failingAppData({ read }))
      expect(await workflowConfigState(unreadable, environmentFiles, environment, 'de')).toEqual({
        source: 'local',
        config: workflowDefaults('de')
      })
    }
  )

  it('liest .minimap/workflow.json mit denselben Prüfungen wie die lokale, auch alte Farben', async () => {
    const columns = config.columns.map((column) => (column.id === 'build' ? { ...column, color: 'amber' } : column))
    await put(
      '.minimap/workflow.json',
      JSON.stringify({ version: 1, root: 'docs/features', columns, mapping: config.mapping, fallback: 'inbox' })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.source).toBe('repo')
    expect(state.hash).toMatch(/./)
    expect(state.config.root).toBe('docs/features')
    expect(state.config.columns.find(({ id }) => id === 'build')!.color).not.toBe('amber')
    // Was fehlt, kommt aus der Vorgabe.
    expect(state.config.prompt).toContain('{{datei}}')
  })

  it('liest .scratch/workflow.json nicht mehr und legt .minimap beim Anlegen an', async () => {
    await put('.scratch/workflow.json', JSON.stringify({ version: 1, root: 'alt' }))
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toEqual({ kind: 'none' })
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({ source: 'local' })
    // Auch unabhängig vom Basisordner `root`: Die Datei liegt immer unter `.minimap`.
    expect(
      await writeRepoConfig(environmentFiles, environment, { ...config, root: 'docs/features' }, null)
    ).toMatchObject({ kind: 'saved' })
    expect(JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).root).toBe('docs/features')
    expect(JSON.parse(await readFile(join(environment, '.scratch/workflow.json'), 'utf8')).root).toBe('alt')
  })

  it('fällt bei einer kaputten Datei oder neueren Fassung auf die lokale zurück und sagt es', async () => {
    await put('.minimap/workflow.json', '{ kaputt')
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      problem: 'invalid'
    })
    await put('.minimap/workflow.json', JSON.stringify({ version: 2 }))
    expect(await workflowConfigState(local(), environmentFiles, environment, 'de')).toMatchObject({
      source: 'local',
      problem: 'version'
    })
  })

  it('liest eine Datei mit BOM wie eine ohne (Editor speichert mit Marke)', async () => {
    await put(
      '.minimap/workflow.json',
      '﻿' +
        JSON.stringify({
          version: 1,
          root: 'docs/features',
          columns: config.columns,
          mapping: config.mapping,
          fallback: 'inbox'
        })
    )
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toMatchObject({
      kind: 'ok',
      config: { root: 'docs/features' }
    })
  })

  it('schreibt stabiles JSON und nie über eine fremde Änderung', async () => {
    const created = await writeRepoConfig(environmentFiles, environment, config, null)
    expect(created.kind).toBe('saved')
    const text = await readFile(join(environment, '.minimap/workflow.json'), 'utf8')
    expect(text).toBe(repoConfigText(config))
    expect(text.endsWith('}\n')).toBe(true)
    expect(Object.keys(JSON.parse(text))).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession',
      'prompt',
      'featurePrompt',
      'boardPrompt'
    ])
    // Anlegen überschreibt nie.
    expect(await writeRepoConfig(environmentFiles, environment, config, null)).toEqual({ kind: 'exists' })
    const read = await readRepoConfig(environmentFiles, environment, 'de')
    if (read.kind !== 'ok') throw new Error(read.kind)
    expect(await writeRepoConfig(environmentFiles, environment, { ...config, root: 'docs' }, read.hash)).toMatchObject({
      kind: 'saved'
    })
    // Der alte Stand gilt nicht mehr.
    expect(await writeRepoConfig(environmentFiles, environment, { ...config, root: 'anders' }, read.hash)).toEqual({
      kind: 'changed'
    })
    expect(JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).root).toBe('docs')
  })

  it('lässt prompt, featurePrompt und boardPrompt weg, wenn es Datei-Vorlagen gibt', async () => {
    expect(Object.keys(JSON.parse(repoConfigText(config, false)))).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession'
    ])
    expect(await writeRepoConfig(environmentFiles, environment, config, null, false)).toMatchObject({ kind: 'saved' })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8'))
    expect(written).not.toHaveProperty('prompt')
    expect(written).not.toHaveProperty('featurePrompt')
    expect(written).not.toHaveProperty('boardPrompt')
    // Die Datei bleibt lesbar; die Texte fallen auf die Vorgabe zurück.
    expect(await readRepoConfig(environmentFiles, environment, 'de')).toMatchObject({ kind: 'ok' })
  })

  it('liest epics aus .minimap/workflow.json und lässt ungültige Einträge weg (workflow-board/48)', async () => {
    await put(
      '.minimap/workflow.json',
      JSON.stringify({
        version: 1,
        epics: [
          { id: 'farm', title: 'Farm' },
          { id: 'farm', title: 'Doppelt' },
          { id: 'Welt', title: 'Welt' },
          { id: 'dorf', title: 'Dorf', description: 'Häuser.' }
        ]
      })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config.epics).toEqual([
      { id: 'farm', title: 'Farm', description: '', features: [] },
      { id: 'dorf', title: 'Dorf', description: 'Häuser.', features: [] }
    ])
  })

  it('behält beim Speichern über „Workflow konfigurieren“ epics und unbekannte Schlüssel unverändert (workflow-board/48)', async () => {
    const epics = [
      { id: 'farm', title: 'Farm und Wirtschaft', description: 'Felder und Handel.', features: [] },
      { id: 'welt', title: 'Welt', description: '', features: [] }
    ]
    // Die bekannten Schlüssel in der Folge der App, die unbekannten dahinter.
    const file = {
      ...(JSON.parse(repoConfigText({ ...config, epics })) as Record<string, unknown>),
      epics: [
        {
          id: 'farm',
          title: 'Farm und Wirtschaft',
          description: 'Felder und Handel.',
          farbe: 'moss',
          eigen: { tief: [1, 2] }
        },
        { id: 'welt', title: 'Welt', notiz: 'bleibt' }
      ],
      team: 'Dorf',
      zusatz: { a: 1 }
    }
    const text = `${JSON.stringify(file, null, 2)}\n`
    await put('.minimap/workflow.json', text)
    // Derselbe Weg wie der Dialog: Stand lesen, über IPC schicken (Prüfung des Vertrags), prüfen, schreiben.
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config.epics.map(({ id }) => id)).toEqual(['farm', 'welt'])
    const sent = v.parse(workflow.saveConfig.input, { config: structuredClone(state.config), hash: state.hash })
    const wanted = normalizeConfig(sent.config, workflowDefaults('de'))
    expect(await writeRepoConfig(environmentFiles, environment, wanted, state.hash!)).toMatchObject({ kind: 'saved' })
    expect(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')).toBe(text)

    // Eine Änderung lässt die unbekannten Schlüssel hinter den bekannten stehen.
    const again = await workflowConfigState(local(), environmentFiles, environment, 'de')
    const changed = {
      ...again.config,
      root: 'docs',
      epics: [{ ...again.config.epics[1]!, title: 'Welt neu' }, again.config.epics[0]!]
    }
    expect(await writeRepoConfig(environmentFiles, environment, changed, again.hash!, false)).toMatchObject({
      kind: 'saved'
    })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(Object.keys(written)).toEqual([
      'version',
      'root',
      'columns',
      'mapping',
      'fallback',
      'sessionTarget',
      'ticketSession',
      'featureSession',
      'epics',
      'team',
      'zusatz'
    ])
    expect(written['epics']).toEqual([
      { id: 'welt', title: 'Welt neu', notiz: 'bleibt' },
      {
        id: 'farm',
        title: 'Farm und Wirtschaft',
        description: 'Felder und Handel.',
        farbe: 'moss',
        eigen: { tief: [1, 2] }
      }
    ])
  })

  it('repoConfigText ohne Vorlagen schreibt epics und lässt unbekannte Schlüssel stehen (workflow-board/48)', () => {
    const epics = [{ id: 'farm', title: 'Farm', description: 'Felder.', features: [] }]
    const previous = JSON.stringify({ version: 1, team: 'Dorf', zusatz: { a: 1 } })
    const written = JSON.parse(repoConfigText({ ...config, epics }, false, previous)) as Record<string, unknown>
    expect(written['epics']).toEqual([{ id: 'farm', title: 'Farm', description: 'Felder.' }])
    expect(written).toMatchObject({ team: 'Dorf', zusatz: { a: 1 } })
    expect(written).not.toHaveProperty('prompt')
    expect(Object.keys(written).slice(-3)).toEqual(['epics', 'team', 'zusatz'])
  })

  it('nimmt beim Anlegen im Repository unbekannte Schlüssel des lokalen Eintrags mit (workflow-board/48)', async () => {
    const epics = [{ id: 'farm', title: 'Farm', description: '', features: [] }]
    const carried = { ...config, epics: [{ id: 'farm', title: 'Farm', farbe: 'moss' }], team: 'Dorf' }
    expect(
      await writeRepoConfig(environmentFiles, environment, { ...config, epics }, null, false, carried)
    ).toMatchObject({ kind: 'saved' })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(written).toMatchObject({ team: 'Dorf', epics: [{ id: 'farm', title: 'Farm', farbe: 'moss' }] })
    // Bekannte Schlüssel des lokalen Eintrags gelten nicht als unbekannt: ohne Vorlagen in der Datei bleibt `prompt` draußen.
    expect(written).not.toHaveProperty('prompt')
  })

  it('fällt bei ungültigen Werten bekannter Schlüssel weiter auf die Vorgabe zurück und behält unbekannte (workflow-board/48)', async () => {
    await put(
      '.minimap/workflow.json',
      JSON.stringify({ version: 1, root: 42, columns: 'kaputt', epics: 'keine Liste', team: 'Dorf' })
    )
    const state = await workflowConfigState(local(), environmentFiles, environment, 'de')
    expect(state.config).toEqual(workflowDefaults('de'))
    expect(await writeRepoConfig(environmentFiles, environment, state.config, state.hash!)).toMatchObject({
      kind: 'saved'
    })
    const written = JSON.parse(await readFile(join(environment, '.minimap/workflow.json'), 'utf8')) as Record<
      string,
      unknown
    >
    expect(written).toMatchObject({ root: '.scratch', team: 'Dorf' })
    expect(written).not.toHaveProperty('epics')
    expect(Object.keys(written).at(-1)).toBe('team')
  })

  it('schreibt nicht durch einen Verweis nach draußen', async () => {
    await mkdir(join(temp, `aussen-${counter}`), { recursive: true })
    await rm(join(environment, '.minimap'), { recursive: true, force: true })
    await symlink(
      join(temp, `aussen-${counter}`),
      join(environment, '.minimap'),
      process.platform === 'win32' ? 'junction' : 'dir'
    )
    expect(await writeRepoConfig(environmentFiles, environment, config, null)).toEqual({ kind: 'refused' })
    expect(await readdir(join(temp, `aussen-${counter}`))).toEqual([])
  })
})
