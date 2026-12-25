/** Fragen zur Software: was sie ist, woraus sie besteht, was in ihr geschieht. */
import type { DiagramQuestion } from './question'
import { shopDiagram } from './shop'

const mermaid = (title: string, ...code: string[]) => ({ type: 'mermaid', title, code: code.join('\n') })

export const SOFTWARE_QUESTIONS: readonly DiagramQuestion[] = [
  {
    id: 'what-is-this',
    area: 'software',
    question: 'What is this, and who is it for?',
    read: 'README and product docs, then the entry point and every call to an outside system.',
    show: 'The system in the middle, the people who use it and the systems it cannot work without. Nothing from inside.',
    example: {
      title: 'The shop sells goods and lets others handle money and mail',
      text: 'Like a small shop in town: it serves you itself, but the card machine belongs to the bank.',
      diagram: shopDiagram(
        'context',
        'Web shop',
        ['customer', 'shop', 'payments', 'mail'],
        ['buys', 'charges', 'notifies']
      )
    }
  },
  {
    id: 'what-is-it-made-of',
    area: 'software',
    question: 'What is it made of, and what does each part do?',
    read: 'Manifests, build and container files: each thing that runs or stores on its own is one part.',
    show: 'The running parts with one everyday job each. Folders and classes stay out.',
    example: {
      title: 'Three parts share the work: show, check, remember',
      text: 'The storefront is the shop window, the order desk checks, the order book remembers.',
      diagram: shopDiagram(
        'container',
        'Inside the web shop',
        ['customer', 'web', 'api', 'store'],
        ['browses', 'orders', 'writes']
      )
    }
  },
  {
    id: 'what-happens-when',
    area: 'software',
    question: 'What happens when I click this?',
    read: 'The handler of the button or command, then the hand-overs until the user sees a result. One line that proves each arrow is enough.',
    show: 'The steps in order, at most five participants. Only the good case; name the bad case in the text.',
    example: {
      title: 'One click travels through three hands',
      text: 'The storefront hands the order to the desk, the desk writes it down and only then asks for the money.',
      diagram: shopDiagram(
        'dynamic',
        'Clicking "Buy"',
        ['customer', 'web', 'api', 'store', 'payments'],
        ['browses', 'orders', 'writes', 'pays']
      )
    }
  },
  {
    id: 'where-does-my-data-go',
    area: 'software',
    question: 'Where does my data go, and who can see it?',
    read: 'Everything that writes files, databases or logs, and every request that leaves the machine with user data.',
    show: 'The way of the data to each place that keeps it. Make clear what stays in the system and what leaves it.',
    example: {
      title: 'Your order stays with us, only the payment leaves the house',
      text: 'The order book is inside the frame. The payment provider is outside and gets the amount, not your order.',
      diagram: shopDiagram(
        'container',
        'Way of an order',
        ['web', 'api', 'store', 'payments'],
        ['orders', 'writes', 'pays']
      ),
      focus: ['pays']
    }
  },
  {
    id: 'where-does-it-run',
    area: 'software',
    question: 'Where does this run: on my computer or somewhere else?',
    read: 'Deployment, container and CI files, installers, and the addresses in the configuration.',
    show: 'Machines as frames, with the parts that run on them.',
    example: {
      title: 'You see the shop on your device, but the orders are kept on our server',
      text: 'Close the browser and the order desk keeps working, like a shop that goes on when you leave.',
      diagram: shopDiagram('deployment', 'Your device and our server', ['web1', 'api1'], ['calls'])
    }
  },
  {
    id: 'what-does-this-word-mean',
    area: 'software',
    question: 'What does this word mean, and what does it belong to?',
    read: 'The glossary, then the type or table with that name and its relations.',
    show: 'The word in the middle and three to five neighbours, with a verb on each line.',
    example: {
      title: 'An order is the note that ties you, the goods and the bill together',
      text: 'One order lists several goods and leads to exactly one bill.',
      diagram: mermaid(
        'What an order is',
        'flowchart LR',
        '  customer([Customer]) -->|places| order[[Order]]',
        '  order -->|lists| goods[Goods]',
        '  order -->|leads to| bill[Bill]'
      )
    }
  },
  {
    id: 'what-does-this-status-mean',
    area: 'software',
    question: 'What does this status mean, and what comes next?',
    read: 'The list of states in the code and every place that changes the state.',
    show: 'All states a user can see, with what moves them on. Internal states stay out.',
    example: {
      title: 'An order is only on its way once it is paid',
      text: 'Until then you can still call it back.',
      diagram: mermaid(
        'Life of an order',
        'stateDiagram-v2',
        '  [*] --> Open',
        '  Open --> Paid: money arrived',
        '  Open --> Cancelled: you call it back',
        '  Paid --> Sent: parcel handed over',
        '  Sent --> [*]',
        '  Cancelled --> [*]'
      )
    }
  },
  {
    id: 'why-did-it-break',
    area: 'software',
    question: 'Why did it break?',
    read: 'The error message, the failing line, and the last change before it. Keep apart what is proven and what you suspect.',
    show: 'Cause to effect in one chain, three to five links, ending in what the user saw.',
    example: {
      title: 'A full disk stopped the order book, so the shop could not say yes',
      text: 'The click was fine. The last link is where you noticed it, the first is where it is fixed.',
      diagram: mermaid(
        'From the cause to the message',
        'flowchart LR',
        '  disk[Disk is full] --> book[Order book cannot write]',
        '  book --> desk[Order desk refuses]',
        '  desk --> seen([You see: Order failed])'
      )
    }
  }
]
