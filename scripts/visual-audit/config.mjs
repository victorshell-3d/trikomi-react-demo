export const VIEWPORTS = [
  { id: 'desktop-1440', width: 1440, height: 900, mobile: false, label: 'Desktop 1440×900' },
  { id: 'laptop-1280', width: 1280, height: 720, mobile: false, label: 'Laptop 1280×720' },
  { id: 'tablet-1024', width: 1024, height: 768, mobile: false, label: 'Tablet Landscape 1024×768' },
  { id: 'tablet-768', width: 768, height: 1024, mobile: true, label: 'Tablet Portrait 768×1024' },
  { id: 'mobile-390', width: 390, height: 844, mobile: true, label: 'Mobile 390×844' },
  { id: 'mobile-360', width: 360, height: 640, mobile: true, label: 'Small Mobile 360×640' },
];

export const APP_CONFIGS = {
  'jewelry-configurator': {
    distDir: 'jewelry-configurator',
    baseQuery: '?piece=010',
    waitMs: 3200,
    flows: [
      { id: 'default', label: 'Default (Émeraude 10)', steps: [] },
      {
        id: 'fine-tune-open',
        label: 'Inspector FINE TUNE Expanded',
        viewports: ['desktop-1440', 'laptop-1280', 'tablet-1024'],
        steps: [
          { click: '.accordion-btn', waitMs: 450, optional: true },
        ],
      },
      {
        id: 'flora-003',
        label: 'Flora 03 Framing',
        urlQuery: '?piece=003',
        viewports: ['laptop-1280', 'mobile-390'],
        steps: [],
      },
    ],
  },
  viewer: {
    distDir: 'viewer',
    baseQuery: '',
    waitMs: 3200,
    flows: [
      { id: 'default', label: 'Default (Sidebar Open)', steps: [] },
      {
        id: 'sidebar-toggled',
        label: 'Sidebar Closed',
        viewports: ['laptop-1280', 'mobile-390'],
        steps: [
          { click: 'button[title="Toggle Left Sidebar"], .mobile-toggle-btn', waitMs: 400, optional: true },
        ],
      },
      {
        id: 'edit-gizmo',
        label: 'Editing Mode (Gizmo Buttons)',
        viewports: ['laptop-1280'],
        steps: [
          { click: 'button[title="Toggle Object Editing Mode"]', waitMs: 400, optional: true },
        ],
      },
    ],
  },
  'eyewear-tryon': {
    distDir: 'eyewear-tryon',
    baseQuery: '',
    waitMs: 3400,
    flows: [
      { id: 'default', label: 'Eyewear Studio Default', steps: [] },
      {
        id: 'collections-filter',
        label: 'Collections → Titanium & Wire Filter',
        viewports: ['laptop-1280', 'mobile-390'],
        steps: [
          { clickText: 'Collections', selector: '.trikomi-nav__link, button', waitMs: 500, optional: true },
          { clickText: 'Titanium & Wire', selector: '.trikomi-collections-bar button', waitMs: 500, optional: true },
        ],
      },
      {
        id: 'my-looks',
        label: 'My Looks Tab',
        viewports: ['laptop-1280'],
        steps: [
          { clickText: 'My Looks', selector: '.trikomi-nav__link, button', waitMs: 450, optional: true },
        ],
      },
    ],
  },
  'box-configurator': {
    distDir: 'box-configurator',
    baseQuery: '',
    waitMs: 2800,
    flows: [
      { id: 'landing', label: 'Landing Page Hero', steps: [] },
      {
        id: 'editor-3d',
        label: 'Editor 3D Mockup',
        urlQuery: '?template=box-mailer',
        waitMs: 3400,
        steps: [],
      },
      {
        id: 'editor-appearance',
        label: 'Editor Appearance Tab',
        urlQuery: '?template=box-mailer',
        waitMs: 3000,
        viewports: ['laptop-1280', 'mobile-390'],
        steps: [
          { clickText: 'Appearance', selector: '.sidebar-tab-trigger, button', waitMs: 450, optional: true },
        ],
      },
      {
        id: 'editor-split',
        label: 'Split View (2D + 3D)',
        urlQuery: '?template=box-mailer',
        waitMs: 3000,
        viewports: ['laptop-1280', 'mobile-390'],
        steps: [
          { clickText: 'Split View', selector: '.view-switcher-btn, button', waitMs: 600, optional: true },
        ],
      },
    ],
  },
};
