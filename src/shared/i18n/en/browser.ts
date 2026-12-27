import type { BrowserMessages } from '../de/browser'

/** Texts: see ../index.ts. Section `browser`: the Studio browser view (design-studio/09). */
export const browser: BrowserMessages = {
  heading: 'Studio',
  model: 'Product model',
  tabs: 'Browser tabs',
  draftUnavailable: 'The source of this comment is unavailable.',
  resumeDraft: 'Resume comment',
  draftFailure: {
    title: 'Comment not saved',
    body: 'The draft could not be saved locally. Cancel to keep the tab and your text open.',
    action: 'Try again'
  },
  draftLeave: {
    body: 'The Studio comment could not be saved. If you discard changes, only unsaved changes will be lost when closing. The last saved version will be kept.',
    keep: 'Keep editing',
    discard: 'Discard unsaved changes'
  },
  newTab: 'New tab',
  closeTab: 'Close tab',
  limit: 'At most 8 tabs',
  untitled: 'New tab',
  /** The tab the session may check after approval (design-studio/20). */
  checkTab: 'Check tab',
  back: 'Back',
  forward: 'Forward',
  reload: 'Reload',
  stop: 'Stop',
  address: 'Address',
  origin: {
    file: 'Local file',
    'local-server': 'Local server',
    external: 'External'
  },
  modes: 'Mode',
  mode: {
    browse: 'Browse',
    elements: 'Mark elements',
    area: 'Mark area'
  },
  loading: 'Loading',
  empty: {
    title: 'No tab open',
    open: 'Open prototype'
  },
  problem: {
    unreachable: 'Dev server not reachable',
    blocked: 'Address blocked',
    crashed: 'Browser tab was terminated',
    unavailable: 'Browser not available',
    failed: 'Page not loaded',
    retry: 'Try again',
    changeAddress: 'Change address'
  },
  frozen: 'Frozen page',
  newVersion: 'New version available',
  viewport: {
    label: 'Viewport',
    fit: 'Fit to area',
    desktop: 'Desktop',
    tablet: 'Tablet',
    mobile: 'Mobile',
    custom: 'Custom size',
    customEdit: 'Custom size …',
    size: (width: number, height: number) => `${width} × ${height}`,
    scaled: (percent: number) => `${percent} %`,
    fitted: 'fitted',
    dialog: {
      title: 'Custom size',
      unit: 'CSS pixels',
      width: 'Width (320–1920)',
      height: 'Height (320–1440)',
      outOfRange: 'Width 320–1920, height 320–1440',
      cancel: 'Cancel',
      apply: 'Apply'
    }
  },
  marking: {
    noTarget: 'No target',
    noArea: 'No area',
    chosen: (count: number) => `${count} selected`,
    area: (width: number, height: number) => `Area ${width} × ${height}`,
    limit: 'At most 8 targets',
    unavailable: 'Marking not possible',
    'too-large': 'Capture too large',
    'over-budget': 'Capture storage full',
    elementList: 'Element list …',
    areaInput: 'Enter area …',
    addComment: 'Add comment',
    layer: 'Marking surface',
    roles: {
      button: 'Button',
      link: 'Link',
      heading: 'Heading',
      textbox: 'Text field',
      searchbox: 'Search field',
      combobox: 'Select',
      listbox: 'List',
      option: 'Option',
      checkbox: 'Checkbox',
      radio: 'Radio button',
      switch: 'Switch',
      tab: 'Tab',
      navigation: 'Navigation',
      main: 'Main area',
      banner: 'Header',
      contentinfo: 'Footer',
      region: 'Region',
      form: 'Form',
      dialog: 'Dialog',
      table: 'Table',
      row: 'Row',
      cell: 'Cell',
      columnheader: 'Column header',
      list: 'List',
      listitem: 'List item',
      img: 'Image',
      menuitem: 'Menu item'
    },
    list: {
      title: 'Elements',
      count: (count: number) => `${count} on this page`,
      empty: 'No named elements',
      loading: 'Loading',
      done: 'Done'
    },
    areaDialog: {
      title: 'Enter area',
      unit: 'CSS pixels',
      x: 'x',
      y: 'y',
      width: 'Width',
      height: 'Height',
      'not-a-number': 'Whole numbers from 0 only',
      'too-small': 'At least 8 × 8',
      outside: 'Outside the page',
      cancel: 'Cancel',
      apply: 'Apply'
    }
  }
}
