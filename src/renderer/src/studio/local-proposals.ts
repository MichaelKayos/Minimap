import type { modelIdeas } from '../../../shared/i18n/de/model-ideas'
import type { ProposeIdea } from '../../../shared/studio/ecs-idea'

export function localProposals(words: typeof modelIdeas): ProposeIdea {
  return async (input) => {
    const name =
      input.idea
        .split(/[.!?\n]/)[0]
        ?.trim()
        .slice(0, 64) || words.waiting
    const existing = input.types?.some((entry) => entry.title === name)
    const target = existing ? name + ' · ' + words.waiting : name
    const common = { author: words.local, target, idea: input.idea }
    const description = { title: words.description, kind: 'text' }
    return [
      {
        ...common,
        role: words.design,
        assumption: words.question,
        fields: [description, { title: words.status, kind: 'status' }]
      },
      {
        ...common,
        role: words.review,
        assumption: words.deadline,
        fields: [description, { title: words.date, kind: 'date' }]
      }
    ]
  }
}
