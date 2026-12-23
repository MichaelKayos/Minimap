export const modelEvidence = {
  baseline: 'Comparing against the saved baseline. Check sources to read the current state.',
  previous: 'Baseline',
  pin: 'Use as draft baseline',
  staged: 'Save the product model to keep this baseline. This does not confirm a test run.',
  unavailable: 'Unknown revision. Check that the source is accessible and unambiguous.',
  review: {
    code: 'Retest the marking rule.',
    test: 'Run the updated test.',
    docs: 'Compare the requirement with the rule.'
  },
  impact: {
    title: 'What would be affected?',
    uses: 'Usage',
    checks: 'Test case',
    documents: 'Requirement',
    gap: 'Unresolved reference',
    empty: 'No other known uses.',
    test: 'Marking rule test',
    docs: 'Requirement from ticket 19',
    description: 'This list shows what to check again after a change.'
  },
  title: 'Marking rule',
  check: 'Check sources',
  repeat: 'Check again',
  description: 'Checks the rule, its test and ticket 19 locally. Finding a test does not confirm that it passed.',
  code: 'Code',
  test: 'Test',
  docs: 'Requirement',
  missing: 'No unique match',
  changed: 'Changed',
  same: 'Unchanged',
  found: 'New match',
  error: 'Check unavailable',
  pending: 'Checking sources'
}
