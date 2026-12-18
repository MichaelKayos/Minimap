import * as v from 'valibot'

/** Git ist eine Voraussetzung für die Entwicklung, ein Repository ist es nicht. */
export const gitInstallation = v.object({
  state: v.picklist(['ready', 'missing', 'too-old', 'unusable']),
  file: v.nullable(v.string()),
  version: v.nullable(v.string())
})
export type GitInstallation = v.InferOutput<typeof gitInstallation>

export const gitRequirement = v.object({
  installation: gitInstallation,
  repository: v.picklist(['unchecked', 'ready', 'no-repo', 'no-commits', 'untrusted', 'unavailable'])
})
export type GitRequirement = v.InferOutput<typeof gitRequirement>
