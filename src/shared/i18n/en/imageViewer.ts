import type { Messages } from '../de'
export const imageViewer: Messages['imageViewer'] = {
  title: 'Image viewer',
  open: (label) => `Enlarge image · ${label}`,
  position: (at, count) => `${at} of ${count}`,
  previous: 'Previous image',
  next: 'Next image',
  in: 'Zoom in',
  out: 'Zoom out',
  fit: 'Fit',
  original: 'Actual size',
  copy: 'Copy image',
  reveal: 'Show in Explorer',
  pan: 'Pan with the mouse or Shift and the arrow keys',
  copied: 'Image copied',
  failed: 'Could not copy image.'
}
