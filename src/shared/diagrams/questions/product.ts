/** Fragen zur Entwicklung des Produkts: wozu etwas entsteht, wie es entsteht, was es bewirkt. */
import type { DiagramQuestion } from './question'

const mermaid = (title: string, ...code: string[]) => ({ type: 'mermaid', title, code: code.join('\n') })

export const PRODUCT_QUESTIONS: readonly DiagramQuestion[] = [
  {
    id: 'why-are-we-building-this',
    area: 'product',
    question: 'Why are we building this?',
    read: 'The plan or spec, its problem statement and goal, and the feedback it cites.',
    show: 'Problem, idea, hoped-for effect and how we will notice it, as one chain.',
    example: {
      title: 'People give up at the till, so we make paying one step',
      text: 'If the guess is right, fewer full carts are left standing.',
      diagram: mermaid(
        'From the problem to the proof',
        'flowchart LR',
        '  problem[People leave at the till] --> idea[Pay in one step]',
        '  idea --> effect[More people finish]',
        '  effect --> proof([Fewer carts left standing])'
      )
    }
  },
  {
    id: 'what-does-the-user-go-through',
    area: 'product',
    question: 'What does a user go through, and where does it hurt?',
    read: 'User journeys, support tickets, research notes. Scores without a source are your assumption: say so.',
    show: 'The steps from the first wish to the goal, each scored from 1 (bad) to 5 (good).',
    example: {
      title: 'Finding is fun, paying is the sore spot',
      text: 'The dip shows where a better product helps most.',
      diagram: mermaid(
        'Buying a present',
        'journey',
        '  section Choose',
        '    Find it: 5: Customer',
        '    Compare: 4: Customer',
        '  section Buy',
        '    Pay: 2: Customer',
        '    Get the receipt: 4: Customer'
      )
    }
  },
  {
    id: 'how-does-an-idea-become-real',
    area: 'product',
    question: 'How does an idea become something I can use?',
    read: 'Contribution guide, process docs, CI and release files.',
    show: 'The stations in order, with who decides, and the way back when something is not good enough.',
    example: {
      title: 'Every idea passes two checks before it reaches you',
      text: 'A machine checks that nothing broke, a person checks that it is right.',
      diagram: mermaid(
        'From the idea to your screen',
        'flowchart LR',
        '  idea([Idea]) --> build[Build]',
        '  build --> machine{Tests green?}',
        '  machine -->|yes| person{Person agrees?}',
        '  person -->|yes| release([You get it])',
        '  machine -->|no| build',
        '  person -->|no| build'
      )
    }
  },
  {
    id: 'what-comes-first',
    area: 'product',
    question: 'What comes first, and what is waiting for what?',
    read: 'Open tickets with their blockers, milestones and the roadmap.',
    show: 'Pieces of work and what each one waits for. Mark what can start now. No dates nobody promised.',
    example: {
      title: 'The order book comes first, two things wait for it',
      text: 'Like a house: no roof before the walls.',
      diagram: mermaid(
        'What waits for what',
        'flowchart LR',
        '  book([Now: order book]) --> pay[Pay in one step]',
        '  book --> history[See old orders]',
        '  pay --> refund[Give money back]'
      )
    }
  },
  {
    id: 'which-option',
    area: 'product',
    question: 'Which option should we take, and why?',
    read: 'Decision records and the options in the plan. Name what each option costs.',
    show: 'The one question that decides, and where each answer leads.',
    example: {
      title: 'It depends on one thing: do we want to keep card data ourselves?',
      text: 'Keeping it means more freedom and much more duty, so we let the provider do it.',
      diagram: mermaid(
        'The question that decides',
        'flowchart TD',
        '  ask{Keep card data ourselves?} -->|yes| own[Own till: free, but strict rules]',
        '  ask -->|no| provider([Chosen: provider, simple but with a fee])'
      )
    }
  },
  {
    id: 'why-is-it-done-this-way',
    area: 'product',
    question: 'Why is it done this way?',
    read: 'Decision records, rules and process docs, then the pull request that brought it. A reason nobody wrote down is your guess: say so.',
    show: 'What the rule prevents: the way with it and the way without it, each to its end.',
    example: {
      title: 'We count the money before the parcel leaves, because parcels do not come back',
      text: 'Like a ticket check at the door: checking later is too late.',
      diagram: mermaid(
        'With and without the rule',
        'flowchart LR',
        '  order[Order arrives] --> rule{Wait for the money?}',
        '  rule -->|yes, our rule| safe([Paid, then sent])',
        '  rule -->|no| sent[Sent at once] --> lost([Some never pay])'
      )
    }
  },
  {
    id: 'what-does-this-change-do',
    area: 'product',
    question: 'What does this change do for me?',
    read: 'The pull request, its tickets and the diff.',
    show: 'Before above after, in what the user does. The code stays out.',
    example: {
      title: 'Three steps to pay become one',
      text: 'The same thing happens, you just fill in less.',
      diagram: mermaid(
        'Before and after',
        'flowchart LR',
        '  subgraph Before',
        '    address[Type address] --> card[Type card] --> confirm[Confirm]',
        '  end',
        '  subgraph After',
        '    once([Confirm once])',
        '  end'
      )
    }
  }
]
