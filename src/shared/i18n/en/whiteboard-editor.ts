import type { WhiteboardEditorMessages } from '../de/whiteboard-editor'

/** The whiteboard editor: header, toolbar, quick actions and inspector (whiteboard-canvas/07). */
export const whiteboardEditor: WhiteboardEditorMessages = {
  content: 'Content',
  contentTitle: 'Insert project content',
  tools: 'Drawing tools',
  surface: 'Drawing area',
  select: 'Select',
  undo: 'Undo',
  redo: 'Redo',
  more: 'More actions',
  quickBar: 'Quick edit',
  objectMore: 'More actions for the selection',
  menu: {
    label: 'Actions',
    details: 'Open details',
    remove: 'Remove'
  },
  inspector: {
    label: 'Details',
    close: 'Close details',
    board: 'Board',
    many: 'Multiple selection',
    manyCount: (count: number) => `${count} items`,
    group: 'Group',
    edge: 'Connection',
    kinds: { text: 'Text', file: 'File', link: 'Link', group: 'Group' },
    untitled: 'Untitled',
    contents: 'Contents',
    nodes: 'Items',
    edges: 'Connections',
    geometry: 'Position and size',
    x: 'X',
    y: 'Y',
    width: 'Width',
    height: 'Height',
    apply: 'Apply',
    look: 'Appearance',
    actions: 'Edit',
    members: (count: number) => `Items · ${count}`,
    editText: 'Edit text',
    flip: 'Reverse direction',
    fit: 'Fit selection',
    remove: 'Remove',
    connection: (from: string, to: string) => `${from} → ${to}`
  }
}
