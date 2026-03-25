# Frontend Branding Implementation Plan

## A. Feature Summary

This feature is a safe, runtime-only branding layer for a multitenant Next.js app.

Final scope:

- Each `appKey` has a fixed `AppPreset`.
- The app preset is the immutable visual baseline for that app.
- Non-enterprise tenants always use the app preset runtime defaults as-is.
- Only tenants with `enterprise_branding_enabled` can publish runtime branding overrides.
- The only runtime-editable shadcn-inspired knobs are:
  - `theme`
  - `chartColor`
  - `radius`
  - `menuAccent`
- Optional non-structural assets can live in the same feature area:
  - `logo`
  - `logoDark`
  - `favicon`
  - `loginBackground`
  - `brandDisplayName`

Out of scope for runtime editing:

- `style`
- `baseColor`
- `heading`
- `font`
- `iconLibrary`
- `menu`
- `base`
- `rtl`

These remain fixed by app preset and are shown as read-only values in the frontend.

Core resolution model:

- non-enterprise tenant:
  - resolved theme = app preset runtime defaults
- enterprise tenant without published override:
  - resolved theme = app preset runtime defaults
- enterprise tenant with published override:
  - resolved theme = app preset runtime defaults + tenant override

## B. Frontend Architecture

### Page shape

Recommended route:

- `app/(dashboard)/settings/branding/page.tsx`

The page should have three main areas:

1. Preset summary
   - read-only app preset values
   - clearly split into:
     - locked structural/build-time fields
     - preset defaults for runtime-safe fields

2. Enterprise branding editor
   - visible for all tenants
   - editable only when enterprise branding is enabled
   - non-enterprise tenants see disabled controls with explanatory copy

3. Live preview
   - shows the resolved theme for the current draft
   - updates instantly without publishing
   - never mutates published tenant state until save succeeds

### Draft vs published

The frontend should treat branding as two layers:

- `publishedOverride`
  - what is currently live for the tenant
- `draftOverride`
  - local form state in the current session

Preview always resolves from:

- `appPreset.runtimeDefaults + draftOverride`

Published theme outside the settings page should resolve from:

- `appPreset.runtimeDefaults + publishedOverride`

### Save flow

Recommended save model:

1. Load `BrandingSettingsResponse`.
2. Initialize draft from `publishedOverride`.
3. User edits runtime-safe knobs.
4. Preview updates immediately from local draft.
5. User clicks `Publish branding`.
6. Frontend submits only editable runtime values and allowed assets.
7. On success:
   - replace `publishedOverride`
   - sync `draftOverride`
   - keep preview equal to published state

### Non-enterprise behavior

Non-enterprise tenants should still see:

- app preset summary
- runtime branding editor section
- preview panel

But editor controls should be disabled and wrapped in explicit gating UI:

- lock badge
- short explanation
- optional upgrade CTA

## C. Recommended Component Tree

Top-level route:

- `BrandingSettingsPage`

Suggested tree:

```text
BrandingSettingsPage
├── BrandingPageHeader
├── BrandingStatusBanner
├── BrandingLayout
│   ├── BrandingLeftColumn
│   │   ├── BrandingPresetSummary
│   │   │   ├── BrandingPresetIdentityCard
│   │   │   ├── BrandingLockedFieldsSection
│   │   │   └── BrandingRuntimeDefaultsSection
│   │   ├── BrandingEnterpriseEditor
│   │   │   ├── BrandingCapabilityGate
│   │   │   ├── BrandingThemeControls
│   │   │   │   ├── ThemeKnobField name="theme"
│   │   │   │   ├── ThemeKnobField name="chartColor"
│   │   │   │   ├── ThemeKnobField name="radius"
│   │   │   │   └── ThemeKnobField name="menuAccent"
│   │   │   ├── BrandingAssetSection
│   │   │   ├── BrandingResetActions
│   │   │   └── BrandingPublishBar
│   └── BrandingRightColumn
│       └── BrandingPreview
│           ├── BrandingPreviewToolbar
│           ├── BrandingPreviewFrame
│           └── BrandingPreviewNotes
└── ThemeApplyProvider
```

Supporting components:

- `LockedFieldRow`
- `PresetValueBadge`
- `DraftDirtyIndicator`
- `BrandingSaveStateNotice`
- `BrandingPreviewShell`
- `BrandingPreviewSidebarMock`
- `BrandingPreviewChartMock`

Key rule:

- The preview is a normal React subtree with CSS variables applied through a local provider.
- It is not a separate DOM mutation system and does not rewrite app structure.

## D. State Model

Recommended page state:

```ts
type BrandingPageState = {
  appPreset: AppPreset
  capabilities: BrandingCapabilities
  publishedOverride: RuntimeBrandOverride | null
  draftOverride: RuntimeBrandOverride
  publishedAssets: BrandAssets | null
  draftAssets: BrandAssetsDraft
  previewResolvedTheme: ResolvedTheme
  loadingState: "idle" | "loading" | "ready" | "error"
  saveState: "idle" | "saving" | "success" | "error"
  resetState: "idle" | "resetting"
  isDirty: boolean
  fieldErrors: Partial<Record<BrandingEditableField, string>>
  assetErrors: Partial<Record<BrandAssetField, string>>
  globalError: string | null
}
```

Derived values:

- `canEditBranding`
  - from `capabilities.enterpriseBrandingEnabled`
- `resolvedPublishedTheme`
  - `resolveTheme(appPreset, publishedOverride)`
- `resolvedDraftTheme`
  - `resolveTheme(appPreset, draftOverride)`
- `hasRuntimeChanges`
  - compare draft runtime values to published runtime values
- `hasAssetChanges`
  - compare draft assets to published assets

Important frontend rule:

- `draftOverride` should store only tenant-editable keys.
- It should not mirror locked preset fields into mutable form state.

## E. API Contract Assumptions

Recommended frontend-facing contracts:

### Read settings

- `GET /api/tenants/:tenantId/branding-settings`

Returns:

- app preset
- capabilities
- published runtime override
- published assets
- resolved published theme

### Save settings

- `PATCH /api/tenants/:tenantId/branding-settings`

Request payload should contain only:

- editable runtime override fields
- editable assets

No build-time preset fields should be accepted from this form.

### Response model

The frontend should assume the server returns a normalized payload:

- `appPreset`
- `capabilities`
- `publishedOverride`
- `resolvedTheme`
- `assetUrls`

Backend detail is intentionally minimal here. The frontend contract only needs stable interfaces.

## F. Theme Application Strategy

### Runtime application

Use CSS variables as the runtime theme application mechanism.

Recommended model:

1. Keep app preset locked fields out of runtime mutation logic.
2. Resolve only runtime-safe values into CSS variables:
   - semantic theme vars
   - chart vars
   - radius var
   - menu accent vars
3. Apply variables through a small provider wrapper.

Suggested provider:

- `ThemeApplyProvider`

Responsibilities:

- accepts a `ResolvedTheme`
- converts resolved token maps into inline CSS custom properties
- applies them to a wrapper element or scoped preview root

### Server-side initial hydration

For the real app shell:

- resolve published theme on the server
- render root theme variables on first paint
- avoid flash from default-to-tenant theme switching

Recommended places:

- root layout tenant shell
- tenant-scoped settings layout

### Client-side preview

For the settings page preview:

- compute `resolvedDraftTheme` in client state
- apply it only to the preview subtree
- do not mutate global document theme while editing

This keeps preview:

- instant
- reversible
- isolated from published state

### Resolver strategy

Use a small shared resolver utility in the frontend:

- `resolveRuntimeBrandTheme(appPreset, override): ResolvedTheme`

It should only know about:

- `theme`
- `chartColor`
- `radius`
- `menuAccent`

It should not attempt to re-resolve:

- fonts
- icon library
- layout structure
- style family

## G. UI/UX Behavior

### Non-enterprise tenant

Should see:

- preset summary
- locked structural fields
- runtime-safe defaults
- disabled branding controls
- preview of effective preset branding
- clear message:
  - `Enterprise branding is required to override runtime theme values.`

Should not see:

- enabled save button
- active file upload for brand assets
- editable runtime controls

### Enterprise tenant

Should see:

- same preset summary
- editable runtime section
- asset section if enabled
- preview reflecting local draft
- dirty state indicator
- reset and publish actions

### Locked preset values

Display locked fields in a read-only summary card:

- style
- baseColor
- heading
- font
- iconLibrary
- menu
- base
- rtl

Recommended UI:

- compact definition rows
- lock icon
- muted explainer:
  - `Defined by app preset`

### Editable runtime knobs

Editable fields should be visually distinct from locked fields.

Recommended controls:

- `theme`
  - swatch picker or visual radio grid
- `chartColor`
  - swatch picker
- `radius`
  - segmented control
- `menuAccent`
  - segmented control

### Preview behavior

Preview should:

- update immediately on field change
- show at least:
  - sidebar sample
  - chart sample
  - card/button/form sample
- include light and dark toggles if your product supports dark mode

### Reset-to-preset behavior

Reset should mean:

- clear runtime override fields back to preset defaults
- keep locked app preset untouched

Recommended actions:

- `Reset runtime values`
- `Reset assets`
- optional `Reset all branding changes`

### Publish/save feel

Recommended publish bar:

- sticky footer inside left column
- primary button:
  - `Publish branding`
- secondary button:
  - `Reset to preset`
- text state:
  - `No changes`
  - `3 unsaved changes`
  - `Publishing...`
  - `Published`

## H. shadcn Alignment

The UX can be inspired by shadcn Create without copying its unsafe model.

Use the same general mental model:

- left-side controls
- right-side preview
- visual swatch selection
- clear grouping of theme knobs

But keep the semantics different:

- show locked preset fields as read-only
- expose only the four runtime-safe controls dynamically
- never imply that style families, fonts, icon libraries, or structural options can be switched live

Recommended framing:

- `App preset`
- `Enterprise runtime branding`
- `Preview`

This preserves the shadcn familiarity while enforcing the product boundary.

## I. Suggested Folder Structure

Recommended App Router structure:

```text
app/
└── (dashboard)/
    └── settings/
        └── branding/
            ├── page.tsx
            ├── loading.tsx
            └── error.tsx

src/
├── features/
│   └── branding/
│       ├── components/
│       │   ├── BrandingSettingsPage.tsx
│       │   ├── BrandingPresetSummary.tsx
│       │   ├── BrandingEnterpriseEditor.tsx
│       │   ├── BrandingPreview.tsx
│       │   ├── BrandingPublishBar.tsx
│       │   ├── ThemeKnobField.tsx
│       │   ├── LockedFieldRow.tsx
│       │   └── ThemeApplyProvider.tsx
│       ├── hooks/
│       │   ├── useBrandingSettings.ts
│       │   ├── useBrandingDraft.ts
│       │   └── useResolvedBrandingPreview.ts
│       ├── lib/
│       │   ├── branding-diff.ts
│       │   ├── branding-gating.ts
│       │   ├── branding-select-options.ts
│       │   └── branding-formatters.ts
│       ├── preview/
│       │   ├── resolve-runtime-brand-theme.ts
│       │   ├── theme-variable-map.ts
│       │   └── preview-mocks.ts
│       └── api/
│           └── branding-settings.client.ts
├── providers/
│   └── tenant-theme-provider.tsx
├── types/
│   └── branding.ts
└── lib/
    └── tenant-theme/
        ├── apply-theme-vars.ts
        └── serialize-theme-vars.ts
```

Why this split:

- `features/branding`
  - settings page feature logic
- `preview/`
  - local draft resolution and preview-only utilities
- `providers/`
  - app-wide consumption of resolved published theme
- `types/branding.ts`
  - shared contract surface

## J. Rollout Strategy

### Phase 1 — Read-only preset display

Build first:

- types
- settings route shell
- API client contract shape
- read-only app preset summary
- resolved published theme consumption provider

Can be mocked:

- branding settings response
- app preset fixtures for `clientor` and `blitzhub`

Goal:

- establish immutable preset model in the UI

### Phase 2 — Enterprise editor + local preview

Build next:

- enterprise gating UI
- local draft state
- runtime-safe control components
- preview resolver for the four editable knobs
- isolated preview panel

Can be previewed immediately:

- theme
- chartColor
- radius
- menuAccent

Goal:

- prove the runtime-only model before wiring publish

### Phase 3 — Publish flow

Build next:

- save button
- dirty-state tracking
- reset-to-preset
- loading/error/success handling
- optimistic or post-save refresh behavior

Depends on backend contracts:

- persisted override shape
- returned resolved theme payload

Goal:

- complete enterprise branding workflow

### Phase 4 — Brand assets and polish

Build last:

- logo/logoDark/favicon/login background inputs
- validation and upload UX
- preview improvements
- dark-mode preview
- accessibility polish

Goal:

- extend branding safely without changing the runtime theming contract

## K. Risks and Boundaries

Explicitly out of scope:

- runtime switching of shadcn style families
- runtime switching of icon libraries
- runtime font rewiring across the app shell
- runtime layout or DOM mutation
- `components.json` mutation as a runtime theming strategy
- dynamic `base` / `rtl` / `baseColor` switching in tenant UI
- full shadcn Create cloning

Main implementation risks:

1. Preview drift
   - if preview resolver and server resolver diverge
   - mitigation:
     - keep a shared variable mapping contract

2. Scope creep
   - product may try to add locked parameters later
   - mitigation:
     - hard-type editable subset
     - keep locked section visually separate

3. Global theme leakage while editing
   - mitigation:
     - preview theme scoped to preview subtree
     - published theme applied only at app shell level

## L. Suggested Implementation Sequence

1. Define types and fixtures first.
2. Build read-only preset summary before any editor logic.
3. Build `resolveRuntimeBrandTheme()` for only the four editable knobs.
4. Build preview panel using local draft state and scoped CSS variables.
5. Add enterprise gating and disable controls for non-enterprise tenants.
6. Add publish/reset flow once backend contract is stable.
7. Add optional asset uploads after runtime theme flow is stable.

De-risking guidance:

- mock the response shape early
- test with two app presets from day one
- snapshot the resolved CSS variable map in unit tests
- keep locked fields outside editable form state
- treat preview and published application as separate layers

This plan keeps the branding feature aligned with the final product decision:

- immutable app preset baseline
- enterprise-only runtime override layer
- runtime-safe CSS variable theming only
- no build-time parameter switching
- no shadcn codegen mutation at runtime
