/** Der Webshop, an dem die Beispiele der C4-Fragen erzählt sind: ein Vorrat, aus dem jede Frage ihre Sicht nimmt. */
import type { C4ElementKind, C4ViewKind } from '../../interactions/c4/model'

interface ShopElement {
  id: string
  label: string
  kind: C4ElementKind
  description: string
  technology?: string
  parent?: string
  ref?: string
  source?: string
}

const ELEMENTS: readonly ShopElement[] = [
  { id: 'customer', label: 'Customer', kind: 'person', description: 'Wants to buy something' },
  { id: 'shop', label: 'Web shop', kind: 'system', description: 'Sells goods', source: 'README.md:1' },
  { id: 'payments', label: 'Payment provider', kind: 'system', description: 'Takes the money' },
  { id: 'mail', label: 'Mail service', kind: 'system', description: 'Delivers messages' },
  {
    id: 'web',
    label: 'Storefront',
    kind: 'container',
    parent: 'shop',
    technology: 'Vue',
    description: 'The shop window: shows goods',
    source: 'web/main.ts:1'
  },
  {
    id: 'api',
    label: 'Order desk',
    kind: 'container',
    parent: 'shop',
    technology: 'Node.js',
    description: 'Checks every order',
    source: 'api/server.ts:12'
  },
  {
    id: 'store',
    label: 'Order book',
    kind: 'container',
    parent: 'shop',
    technology: 'PostgreSQL',
    description: 'Remembers every order',
    source: 'api/database.ts:4'
  },
  { id: 'net', label: 'Internet', kind: 'node', technology: 'HTTPS', description: 'Connects the two' },
  {
    id: 'laptop',
    label: 'Your device',
    kind: 'node',
    parent: 'net',
    technology: 'Browser',
    description: 'Where you click'
  },
  {
    id: 'cloud',
    label: 'Our server',
    kind: 'node',
    parent: 'net',
    technology: 'Linux',
    description: 'Always switched on'
  },
  { id: 'web1', label: 'Shop page', kind: 'instance', parent: 'laptop', ref: 'web', description: 'Loaded on visit' },
  { id: 'api1', label: 'Order desk', kind: 'instance', parent: 'cloud', ref: 'api', description: 'Runs day and night' }
]

const RELATIONS = [
  { id: 'buys', from: 'customer', to: 'shop', label: 'orders goods', protocol: 'HTTPS' },
  { id: 'charges', from: 'shop', to: 'payments', label: 'asks for the money', protocol: 'HTTPS' },
  { id: 'notifies', from: 'shop', to: 'mail', label: 'sends the receipt', protocol: 'SMTP' },
  { id: 'browses', from: 'customer', to: 'web', label: 'clicks "Buy"', protocol: 'HTTPS' },
  { id: 'orders', from: 'web', to: 'api', label: 'hands over the order', protocol: 'JSON', source: 'web/order.ts:8' },
  { id: 'writes', from: 'api', to: 'store', label: 'writes it down', protocol: 'SQL', source: 'api/orders.ts:21' },
  { id: 'pays', from: 'api', to: 'payments', label: 'asks for the money', protocol: 'HTTPS' },
  { id: 'calls', from: 'web1', to: 'api1', label: 'sends the order', protocol: 'HTTPS' }
]

/** Ein Modell mit einer Sicht und nur dem, was sie zeigt, samt den Grenzen darum. */
export function shopDiagram(kind: C4ViewKind, title: string, members: readonly string[], links: readonly string[]) {
  const scope = kind === 'deployment' ? 'net' : 'shop'
  const shown = new Set<string>()
  // Von jedem Teil hinauf zu seinen Grenzen, bei einer Instanz auch zu dem, was sie ausführt.
  const add = (id: string | undefined): void => {
    const element = ELEMENTS.find((each) => each.id === id)
    if (!element || shown.has(element.id)) return
    shown.add(element.id)
    add(element.parent)
    add(element.ref)
  }
  for (const id of [scope, ...members]) add(id)
  return {
    type: 'c4',
    plain: true,
    elements: ELEMENTS.filter(({ id }) => shown.has(id)),
    relations: RELATIONS.filter(({ id }) => links.includes(id)),
    views: [{ id: 'main', kind, title, scope, ...(kind === 'deployment' && { environment: 'Live' }), members, links }]
  }
}
