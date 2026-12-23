/** Media in the native transcript (native-agent-sessions/51): kind, source, excerpt, reason and timestamps. */
export const nativeMedia = {
  kind: {
    image: 'Image',
    'pdf-page': 'PDF page',
    audio: 'Audio',
    video: 'Video',
    transcript: 'Transcript'
  },
  source: 'Source',
  version: (revision: string) => `Version ${revision}`,
  noVersion: 'Version unknown',
  address: 'Address',
  presence: {
    excerpt: 'Excerpt',
    original: 'Original',
    unchecked: 'Original not checked'
  },
  page: (page: number, count: number | undefined) => (count ? `Page ${page} of ${count}` : `Page ${page}`),
  range: (start: string, end: string) => `${start}–${end}`,
  from: (start: string) => `from ${start}`,
  reason: {
    external: 'External · not loaded',
    'no-source': 'No local original',
    'no-player': 'No playback in the app',
    'no-viewer': 'No viewer in the app',
    type: 'Invalid format',
    missing: 'File missing',
    'not-a-file': 'Not a file',
    outside: 'Outside the environment',
    'too-large': 'Too large to preview',
    failed: 'Unreadable'
  },
  load: 'Load preview',
  loading: 'Loading',
  enlarge: 'Show large',
  cues: 'Timestamps',
  cueReference: (time: string) => `Use ${time} as reference`,
  moreCues: 'Show more timestamps'
}
