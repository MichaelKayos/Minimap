export const nativeFork = {
  action: 'Branch or restore',
  title: 'Return to this message',
  branch: 'Open a new chat',
  detail:
    'The earlier conversation and this prompt become an editable draft. The original chat stays intact. No files, approvals or tool output are sent.',
  files: 'Restore files',
  scope: 'Revert selected changes from this message onward in the same working folder. Other files stay as they are.',
  limited:
    'Only files with a verified checkpoint in this app session can be restored. Shell changes and later edits may be missing.',
  empty: 'No verified file changes to restore.',
  preview: 'Draft for the new chat',
  cancel: 'Cancel',
  confirm: 'Restore selected files',
  both: 'Restore files and branch',
  start: 'Create branch',
  failed: 'Could not create the branch. Check the account and working folder.',
  conflict: 'Stopped because a file changed or is unavailable. Already restored files are marked below.',
  done: 'Restored',
  open: 'Open branch',
  long: 'Shorten the draft to 100,000 characters or fewer.',
  loading: 'Checking file versions…',
  user: 'You',
  agent: 'Assistant',
  prefix: 'Branch'
}
