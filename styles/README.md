# Styles (SCSS)

Custom SCSS design system. Tailwind is not used — style elements through descriptive classes.

## Layout

```
styles/
  main.scss                 # entry (imported from app/layout.tsx)
  _tokens.scss              # CSS custom properties (light / .dark)
  _mixins.scss              # breakpoints, focus-ring, truncate
  _base.scss                # reset + body
  components/
    _button.scss            # .ui-btn (components/ui/button.tsx)
    _auth.scss              # login / setup notice
  studio/
    _chrome.scss            # preview viewport, studio chrome
    _editor.scss            # editor shell (header, sidebar, canvas rails, project menu)
  home/
    _page.scss              # marketing home (hero, header, footer, templates, etc.)
```

## Conventions

1. **Tokens first** — use `var(--primary)`, `var(--space-3)`, etc. Do not hard-code theme colors in components.
2. **No BEM** — short, hyphenated class names: `.ui-btn`, `.ui-btn-ghost`, `.auth-form-error`.
   Write every class name in full in SCSS (`.ui-btn-ghost { … }`, not `&-ghost` inside `.ui-btn`) so names are greppable.
3. **CSS modules for local layouts** — colocate `Foo.module.scss` next to the component when styles are not shared.
4. **No inline Tailwind utility classes** — give the element a descriptive class and style it in SCSS.
5. **`cn()`** — still fine for combining class strings; stop relying on `tailwind-merge` behavior for new styles.

## Button API

`components/ui/button.tsx` maps `variant` / `size` props → `.ui-btn-*` classes (see `_button.scss`).

## Migration order (suggested)

1. Auth + header chrome ✅
2. Remaining `components/ui/*` ✅ (button, form, overlay, menu, card)
3. Editor shell ✅ (header, sidebar, canvas rails, playback chrome, project menu, AuthNav)
4. Feature panels ✅ (audio, layers, export, tour, inspectors, dialogs)
5. Home / marketing surface ✅
6. Admin / docs / design-system ✅
7. Remove inline Tailwind utility classNames ✅

### UI class map

| Component | Classes |
|-----------|---------|
| Button | `.ui-btn`, `.ui-btn-ghost`, `.ui-btn-sm`, … |
| Input / Textarea | `.ui-input`, `.ui-textarea` |
| Label / Checkbox | `.ui-label`, `.ui-checkbox` |
| Badge | `.ui-badge`, `.ui-badge-outline`, … |
| Slider | `.ui-slider`, `-track`, `-range`, `-thumb` |
| Dialog / Alert | `.ui-overlay`, `.ui-dialog`, `-header`, `-footer` |
| Tooltip | `.ui-tooltip` |
| Dropdown / Select | `.ui-menu`, `.ui-select-trigger`, … |
| Card | `.ui-card`, `-header`, `-title`, … |
| Home Page | `.home-page`, `-main` |
| Home Header | `.home-header`, `-logo`, `-nav`, `-actions` |
| Home Hero | `.home-hero`, `-title`, `-accent`, `-lede`, `-actions`, `-badge` |
| Home Footer | `.home-footer`, `-grid`, `-brand`, `-links` |
| Templates | `.home-templates`, `-header`, `-grid` |
| Template Card | `.template-card`, `-container`, `-preview`, `-badge`, `-info`, `-admin` |
| Aspect Toggle | `.listing-aspect-toggle`, `-group`, `-btn`, `-icon` |

## Sass setup

`sass` is a devDependency. `next.config.ts` sets `sassOptions.includePaths` to `styles/` so files can `@use 'mixins'`.
