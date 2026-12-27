export interface IssueComment {
  url: string
  body: string
  createdAt: string
  trusted: boolean
}
export interface Issue {
  number: number
  url: string
  title: string
  body: string
  createdAt: string
  trusted: boolean
  comments: readonly IssueComment[]
}
export type TicketAction =
  | { action: 'create'; name: string; text: string; issue: number }
  | { action: 'update'; name: string; text: string; issue: number; added: number }
  | { action: 'untrusted'; issue: number; url: string }
export declare function associationsFrom(text: string): Map<number, string>
export declare function issuesFrom(json: unknown, roles: ReadonlyMap<number, string>): Issue[]
export declare function nextNumber(names: readonly string[]): string
export declare function slugOf(title: string): string
export declare function ticketText(issue: Issue, number: string): string
export declare function planTickets(
  issues: readonly Issue[],
  tickets: readonly { name: string; text: string }[]
): TicketAction[]
