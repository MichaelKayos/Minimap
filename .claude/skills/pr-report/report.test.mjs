import test from 'node:test'
import assert from 'node:assert/strict'
import { render } from './report.mjs'

const repo = 'team/repo'
function pr(number, labels = [], extra = {}) {
  return {
    number,
    title: 'Titel ' + number,
    updated_at: '2026-01-01T10:00:00Z',
    draft: false,
    user: { login: 'Kim' },
    assignees: [],
    labels: labels.map((name) => ({ name })),
    ...extra
  }
}
test('ordnet alle Seiten nach Priorität und zählt überlappende Einträge einmal', () => {
  const html = render(
    [
      [pr(1), pr(2, ['P3'])],
      [pr(2, ['P3']), pr(3, ['priority:P0'])]
    ],
    repo
  )
  assert.deepEqual(
    [...html.matchAll(/\/pull\/(\d+)"/g)].map((m) => m[1]),
    ['3', '2', '1']
  )
  assert.match(html, /3 von 3/)
  assert.match(render([[]], repo), /0 von 0/)
})
test('unterscheidet fehlende und widersprüchliche Angaben von belegtem Fortschritt', () => {
  const html = render(
    [[pr(1, ['P0', 'priority:P2', 'stage:design', 'stage:ideation']), pr(2, ['stage:in-development'])]],
    repo
  )
  assert.match(html, /Konflikt<\/span>/)
  assert.match(html, /Stufe uneindeutig/)
  assert.equal(html.match(/class="filled"/g).length, 4)
  assert.match(render([[pr(3)]], repo), /Ohne Stufe/)
})
test('blockierte PRs und Entwürfe sind auch mit done nicht merge-bereit', () => {
  const labels = ['stage:in-review', 'done']
  const html = render([[pr(1, labels), pr(2, labels, { draft: true }), pr(3, [...labels, 'blocked'])]], repo)
  assert.match(html, /Merge-bereit<\/dt><dd>1/)
  assert.match(html, /Blockiert<\/dt><dd>1/)
})
test('behandelt Fremdtext als Text und lässt Beschreibung und Kommentare weg', () => {
  const html = render(
    [
      [
        pr(1, [], {
          title: '<script>bad()</script>',
          assignees: [{ login: 'A&B' }, { login: 'Alex' }],
          body: 'privat',
          comments: 'vertraulich'
        })
      ]
    ],
    repo
  )
  assert.match(html, /&lt;script&gt;bad/)
  assert.match(html, /@A&amp;B, @Alex/)
  assert.doesNotMatch(html, /<script>bad|privat|vertraulich/)
  assert.throws(() => render([[{}]], repo))
  assert.throws(() => render([[]], 'x/"onclick'))
})
