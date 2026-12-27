// Die Workflows der CI als geprüfte Objekte, für ci-workflows.test.ts und ci-workflows-entwurf.test.ts.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'

const workflow = v.object({
  jobs: v.record(
    v.string(),
    v.object({
      needs: v.optional(v.union([v.string(), v.array(v.string())])),
      if: v.optional(v.unknown()),
      uses: v.optional(v.string()),
      with: v.optional(v.record(v.string(), v.unknown())),
      'runs-on': v.optional(v.unknown()),
      permissions: v.optional(v.record(v.string(), v.string())),
      strategy: v.optional(
        v.object({ 'fail-fast': v.optional(v.union([v.boolean(), v.string()])), matrix: v.unknown() })
      ),
      steps: v.optional(
        v.array(
          v.object({
            run: v.optional(v.string()),
            uses: v.optional(v.string()),
            with: v.optional(v.record(v.string(), v.unknown())),
            if: v.optional(v.unknown()),
            shell: v.optional(v.string()),
            env: v.optional(v.record(v.string(), v.unknown()))
          })
        ),
        []
      )
    })
  )
})

export const raw = (name: string): unknown =>
  parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'))
export const jobsOf = (name: string) => v.parse(workflow, raw(name)).jobs

export const needsOf = (needs: string | string[] | undefined) => (typeof needs === 'string' ? [needs] : (needs ?? []))
export const runs = (jobs: ReturnType<typeof jobsOf>) =>
  Object.entries(jobs).flatMap(([job, { steps }]) => steps.flatMap(({ run }) => (run ? [[job, run] as const] : [])))

export const runList = (jobs: ReturnType<typeof jobsOf>, job: string) =>
  runs({ [job]: jobs[job]! }).map(([, run]) => run)
export const condition = (jobs: ReturnType<typeof jobsOf>, job: string) => String(jobs[job]?.if ?? '')
