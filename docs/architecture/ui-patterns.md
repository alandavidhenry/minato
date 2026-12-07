# UI patterns

## Design tokens

- `src/app/globals.css` is the single source of truth: a Tailwind v4 `@theme` block mapping `--color-*` utilities to OKLCH semantic tokens. Palette is Supabase Studio's (near-black canvas, hairline borders, no shadows, 6px radii, `#3ECF8E` brand). See [ADR-012](../decisions/012-supabase-style-ui-tokens.md).
- Extra tokens beyond shadcn: `--success`, `--warning`, `--info` (+ `-foreground`), `--brand`, `--brand-tint`, `--brand-border`, `--border-strong`, `--field`, `--scrim`, `--sidebar*`.
- **Never hardcode palette classes.** `bg-white` is allowed in two places only: the signature canvas (embedded in PDF) and the QR code (must scan).
- **Dark is default.** Dark values on `:root`, `.light` overrides. A blocking inline script in `src/app/layout.tsx` applies the stored class before paint.
- Typography: Inter (`--font-inter`) and Source Code Pro (`--font-mono`) via `next/font/google`. `body` is `text-sm`.
- `signoff/**` kiosk pages keep their own larger, high-contrast headings, not `PageHeader`, for legibility at a shared terminal.

## App shell and navigation

- `src/components/app-shell.tsx`: sidebar plus 48px top bar (breadcrumbs left; search, bell, theme, avatar right).
- Sidebar modes (`sidebar-control.tsx`, stored in `localStorage` as `sidebar-mode`, default `hover`):
  - `hover`: 56px rail widens to 224px on hover or focus, overlaying content.
  - `expanded`: pinned open, takes layout space.
  - `collapsed`: never widens.
  - The panel stays open while the control menu is open (the menu is portalled).
- `src/components/app-sidebar.tsx`: `useNavGroups()` builds groups from roles. Every item has its own icon. `findActiveItem` uses the longest href match. `SidebarNav` is shared by the desktop panel and mobile drawer.
- Admin groups: Overview, Organisation, Documents, Compliance, Settings.
- Public and kiosk routes (`/auth`, `/signoff`, `/shared`, `/s/`) and signed-out users get top-bar-only chrome.
- Command palette: `src/components/command-palette.tsx` (⌘K / Ctrl+K), built on `cmdk`. Admin only: companies and templates fetched on first open.
- Breadcrumbs: `src/components/breadcrumbs.tsx`. Shown only on nested pages. Dynamic names come from `useBreadcrumbLabel(path, label)` in pages. Excluded on `/documents`, which has its own folder breadcrumb.
- Landing route (`src/app/page.tsx`) redirects by role: admin → `/admin`, customer admin → `/customer/admin/completions`, customer user → `/customer/documents`, tenant staff → `/documents`, signed out → `/auth/signin`.

## Page furniture

- `PageHeader` (`src/components/page-header.tsx`): `{ title, description?, actions?, backHref?, backLabel? }`. `text-xl font-medium`.
- `EmptyState` and `TableSkeleton` replace bespoke empty and loading rows.
- `customer/welcome-header.tsx`: "Welcome back, {name}" with pending counts.

## DataTable

- `src/components/ui/data-table/data-table.tsx`: the one sortable table for admin and customer lists. Built on TanStack Table v9 (`useTable`, `tableFeatures`), not v8.
- Sorting feature declared in `table-features.ts`. `ColumnMeta.align` is `'left' | 'right' | 'center'`.
- Props: `columns`, `data`, `isLoading`, `emptyTitle`/`emptyDescription`, `getRowId`, `rowClassName`, `wrapperClassName` (set `''` when nesting), and uncontrolled or controlled `sorting`/`onSortingChange` (controlled used for CSV/XLSX export on outstanding completions).
- `sort-utils.ts`: `nullableDateSortValue` sorts null as latest.
- The documents browser (`src/app/documents/data-table.tsx`) is separate. It needs row selection, drag and mobile card layout.

## Notification bell

- `src/components/notification-bell.tsx`: badge of overdue completions and templates due for review. Polled every 5 minutes.
- Visible to Admin and Customer Admin only, not to individual users or tenant staff.

## User menu

- `src/components/user-menu.tsx`: avatar dropdown with Profile and Sign Out.
