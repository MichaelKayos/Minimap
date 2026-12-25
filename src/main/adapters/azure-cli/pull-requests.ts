/**
 * Pull Requests lesen (azure-devops/06): die Antworten des Dienstes. Nach der Dokumentation von Microsoft gebaut, am
 * echten Dienst nicht geprüft (ADR 0057).
 */
import * as v from 'valibot'
import type {
  AzurePerson,
  AzurePolicy,
  AzurePullRequest,
  AzureRun,
  AzureStatus,
  AzureThread
} from '../../ports/azure-devops'

const commit = v.optional(v.nullable(v.object({ commitId: v.optional(v.string()) })))
const text = v.nullish(v.string(), '')
const id = v.pipe(v.number(), v.safeInteger())
const person = v.pipe(
  v.object({ id: v.string(), displayName: text }),
  v.transform(({ id, displayName }): AzurePerson => ({ id, name: displayName }))
)

export const pullRequestAnswer = v.pipe(
  v.object({
    pullRequestId: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    title: v.string(),
    description: text,
    status: v.picklist(['active', 'completed', 'abandoned']),
    isDraft: v.nullish(v.boolean(), false),
    sourceRefName: v.string(),
    targetRefName: v.string(),
    lastMergeSourceCommit: commit,
    lastMergeTargetCommit: commit,
    lastMergeCommit: commit,
    mergeStatus: v.nullish(v.string()),
    closedDate: v.nullish(v.string()),
    createdBy: person,
    reviewers: v.nullish(v.array(v.object({ id: v.string(), vote: v.nullish(v.number(), 0) })), []),
    labels: v.nullish(v.array(v.object({ name: v.string(), active: v.nullish(v.boolean(), true) })), []),
    repository: v.object({
      id: v.optional(v.string()),
      name: v.string(),
      project: v.nullish(v.object({ name: v.optional(v.string()) }))
    }),
    /** Der Dienst nennt ihn nur bei einem PR aus einem Fork. */
    forkSource: v.nullish(v.unknown())
  }),
  v.transform((row): AzurePullRequest => ({
    number: row.pullRequestId,
    title: row.title,
    description: row.description,
    status: row.status,
    draft: row.isDraft,
    source: row.sourceRefName,
    target: row.targetRefName,
    head: row.lastMergeSourceCommit?.commitId,
    mergedInto: row.lastMergeTargetCommit?.commitId,
    mergeCommit: row.lastMergeCommit?.commitId,
    mergeStatus: row.mergeStatus ?? undefined,
    closedAt: row.closedDate ?? undefined,
    author: row.createdBy,
    reviewers: row.reviewers,
    labels: row.labels.filter(({ active }) => active).map(({ name }) => name),
    repository: row.repository.name,
    repositoryId: row.repository.id,
    project: row.repository.project?.name,
    fork: row.forkSource != null
  }))
)
export const pullRequestsAnswer = v.array(pullRequestAnswer)

const line = v.nullish(v.object({ line: v.nullish(v.number()) }))
const threadContext = v.nullish(
  v.object({ filePath: v.nullish(v.string()), rightFileStart: line, leftFileStart: line })
)
function placeOf(context: v.InferOutput<typeof threadContext>): string | undefined {
  if (!context?.filePath) return
  const at = context.rightFileStart?.line ?? context.leftFileStart?.line
  return context.filePath.replace(/^\//, '') + (at ? ':' + at : '')
}
/** Der Anfang hat keinen, auf den er antwortet; nennt der Dienst ihn nicht mehr, verweisen die Antworten auf ihn. */
const rootOf = (comments: readonly { id: number; parentCommentId: number }[]): number =>
  comments.find(({ parentCommentId }) => parentCommentId === 0)?.id ??
  Math.min(...comments.map(({ parentCommentId }) => parentCommentId))

export const threadsAnswer = v.pipe(
  v.object({
    value: v.array(
      v.object({
        id,
        status: v.nullish(v.string()),
        isDeleted: v.nullish(v.boolean(), false),
        threadContext,
        comments: v.nullish(
          v.array(
            v.object({
              id,
              parentCommentId: v.nullish(v.number(), 0),
              commentType: v.nullish(v.string()),
              isDeleted: v.nullish(v.boolean(), false),
              content: text,
              author: v.nullish(v.object({ id: text, displayName: text }))
            })
          ),
          []
        )
      })
    )
  }),
  v.transform(({ value }) =>
    value.flatMap((thread): AzureThread[] => {
      const comments = thread.comments
        .filter((one) => !one.isDeleted && one.commentType !== 'system' && one.content.trim())
        .map(({ id, author, content }) => ({
          id,
          author: { id: author?.id ?? '', name: author?.displayName ?? '' },
          text: content
        }))
      if (thread.isDeleted || comments.length === 0) return []
      const open = thread.status === 'active' || thread.status === 'pending'
      return [{ id: thread.id, open, root: rootOf(thread.comments), place: placeOf(thread.threadContext), comments }]
    })
  )
)

/** Der Filter des Dienstes meint den Anfang des Namens; hier zählt nur der ganze. */
export const tipAnswer = (branch: string) =>
  v.pipe(
    v.array(v.object({ name: v.string(), objectId: v.string() })),
    v.transform((refs) => refs.find(({ name }) => name === `refs/heads/${branch}`)?.objectId ?? null)
  )

/** Mindestens ein lesbares Projekt. */
export const anyProjectAnswer = v.object({ value: v.pipe(v.array(v.unknown()), v.nonEmpty()) })

export const accountAnswer = v.pipe(
  v.object({
    authenticatedUser: v.object({
      id: v.string(),
      customDisplayName: v.nullish(v.string()),
      providerDisplayName: v.nullish(v.string())
    })
  }),
  v.transform(({ authenticatedUser: { id, customDisplayName, providerDisplayName } }): AzurePerson => ({
    id,
    name: customDisplayName || providerDisplayName || ''
  }))
)

/** `context` nennt der Dienst intern; darum zählt es nur, wenn es passt. */
export const policiesAnswer = v.array(
  v.pipe(
    v.object({
      status: text,
      configuration: v.object({
        isBlocking: v.nullish(v.boolean(), false),
        type: v.nullish(v.object({ displayName: text })),
        settings: v.fallback(v.nullish(v.object({ displayName: text })), null)
      }),
      context: v.fallback(v.nullish(v.object({ buildId: v.nullish(id) })), null)
    }),
    v.transform(({ status, configuration: { isBlocking, type, settings }, context }): AzurePolicy => ({
      name: settings?.displayName || type?.displayName || '',
      status,
      required: isBlocking,
      runId: context?.buildId ?? undefined
    }))
  )
)

export const runsAnswer = v.array(
  v.pipe(
    v.object({
      id,
      definition: v.object({ id, name: text }),
      status: text,
      result: v.nullish(v.string()),
      sourceVersion: v.nullish(v.string()),
      repository: v.nullish(v.object({ id: v.nullish(v.string()) }))
    }),
    v.transform((row): AzureRun => ({
      id: row.id,
      pipeline: row.definition,
      status: row.status,
      result: row.result ?? undefined,
      commit: row.sourceVersion ?? undefined,
      repositoryId: row.repository?.id ?? undefined
    }))
  )
)

export const statusesAnswer = v.pipe(
  v.object({
    value: v.array(
      v.object({
        id,
        state: text,
        context: v.nullish(v.object({ name: text, genre: text })),
        iterationId: v.nullish(id)
      })
    )
  }),
  v.transform(({ value }) =>
    value.map((row): AzureStatus => ({
      id: row.id,
      name: [row.context?.genre, row.context?.name].filter(Boolean).join('/'),
      state: row.state,
      iteration: row.iterationId ?? undefined
    }))
  )
)

export const iterationAnswer = v.pipe(
  v.object({ value: v.array(v.object({ id })) }),
  v.transform(({ value }) => (value.length > 0 ? Math.max(...value.map((one) => one.id)) : null))
)
