const credentials =
  /(?:\b(?:Bearer|Basic)\s+\S+|-----BEGIN [\w ]*PRIVATE KEY-----|:\/\/[^/\s:]+:[^/\s]+@|\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}))/i

export function hasCredentials(text: string): boolean {
  return credentials.test(text)
}
