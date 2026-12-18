export const nativePlan = {
  title: 'Plan',
  explanation: 'Explore in read-only mode and draft editable steps.',
  mode: 'Describe what you want to plan…',
  create: 'Create plan',
  add: 'Add step',
  remove: 'Remove step',
  dismiss: 'Discard plan',
  edit: 'Edit step',
  mark: 'Mark step complete',
  completed: (done: number, total: number) => done + ' of ' + total + ' done',
  earlier: 'Move up',
  later: 'Move down',
  implement: 'Approve and implement',
  choose: 'Choose file approval or Ask first to implement the open steps.',
  unavailable: 'This session supports planning only. You can update steps manually.',
  invalid: 'Fill in or remove empty steps.',
  actionLabel: 'Permissions for implementation',
  reserved: 'Discard this plan to create another.',
  discard: 'Discard this plan and its progress?',
  cancel: 'Keep plan',
  done: 'All steps marked complete',
  phase: {
    drafting: 'Preparing plan · read only',
    review: 'Ready for review',
    partial: 'Some steps did not fit. Compare the plan with the reply before approving.',
    implementing: 'Implementing',
    reported: 'Agent reported completion. Verify the steps.',
    interrupted: 'Interrupted. Review remaining steps.',
    failed: 'Task failed. Review the open steps.',
    incomplete: 'Check progress and mark finished steps manually.',
    unconfirmed: 'No confirmed result. Review the conversation.'
  },
  request:
    'Plan only. Read the relevant project files as needed, without any changes. Return a concise, ordered Markdown checklist with up to 24 concrete steps, one per line starting with "- [ ] ". Include verification. Do not implement yet.',
  execute:
    'Implement only the approved open steps below, preserving their numbers. Request each necessary approval. After each finished step, report a line containing only "- [x] N" where N is the original step number. Leave blocked or unverified steps open. End with a brief summary.'
}
