import type { WhiteboardInkMessages } from '../de/whiteboard-ink'

/** Drawing on a whiteboard: sticky note, pen, brush, highlighter and eraser (whiteboard-canvas/03). */
export const whiteboardInk: WhiteboardInkMessages = {
  sticky: 'Sticky note',
  stickyTitle: 'Sticky note (N)',
  draw: 'Draw',
  drawTitle: 'Draw (P)',
  palette: 'Pen settings',
  bar: 'Drawing',
  tools: { pen: 'Pen', brush: 'Brush', marker: 'Highlighter', eraser: 'Eraser', move: 'Move' },
  eraserTitle: 'Erase whole strokes (E)',
  moveTitle: 'Move strokes (M)',
  status: (tool: string, width: number) => `${tool} · ${width} px`,
  color: 'Color',
  customColor: 'Custom color',
  colors: ['White', 'Black', 'Blue', 'Teal', 'Green', 'Yellow', 'Orange', 'Red', 'Pink', 'Violet'],
  width: 'Width',
  widthValue: (width: number) => `${width} px`,
  opacity: 'Opacity',
  tip: 'Tip',
  tips: { round: 'Round', flat: 'Flat', taper: 'Tapered', chisel: 'Chisel' },
  reset: 'Reset',
  done: 'Done',
  stroke: (at: number, count: number, tool?: string) => `Stroke ${at} of ${count}${tool ? ` · ${tool}` : ''}`,
  newerFormat: 'Newer format, view only'
}
