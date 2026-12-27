export const nativePreviewControl = {
  title: 'Agent access',
  observe: 'Observe',
  test: 'Observe and interact',
  grant: 'Allow for 15 minutes',
  revoke: 'Revoke',
  active: 'Access active',
  idle: 'Access off',
  ended: 'Access ended',
  expires: 'Until',
  scope: 'Access level',
  hint: 'The agent can inspect this local tab, see screenshots, read console messages and check local HTTP methods, paths and statuses. Close private content first.',
  caution:
    'The agent can also navigate within this site, click, enter test text, scroll and change the viewport. Actions can change data.',
  failed: 'Unable to update access. Check this tab and your project permissions.',
  history: 'Recent steps',
  progress: 'Running',
  states: { failed: 'Failed', passed: 'Passed', completed: 'Completed' },
  tools: {
    check_snapshot: 'Page snapshot',
    check_inspect: 'Element details',
    check_expect: 'Expectation',
    check_capture: 'Screenshot',
    check_logs: 'Console and network',
    check_open: 'Navigation',
    check_click: 'Click',
    check_type: 'Text input',
    check_scroll: 'Scroll',
    check_viewport: 'Viewport'
  }
}
