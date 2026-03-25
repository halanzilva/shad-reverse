export type AppKey = "clientor" | "blitzhub" | (string & {})

export type ThemeName =
  | "neutral"
  | "stone"
  | "zinc"
  | "gray"
  | "amber"
  | "blue"
  | "cyan"
  | "emerald"
  | "fuchsia"
  | "green"
  | "indigo"
  | "lime"
  | "orange"
  | "pink"
  | "purple"
  | "red"
  | "rose"
  | "sky"
  | "teal"
  | "violet"
  | "yellow"
  | "mauve"
  | "olive"
  | "mist"
  | "taupe"

export type RadiusName = "default" | "none" | "small" | "medium" | "large"

export type MenuAccentName = "subtle" | "bold"

export type LockedPresetStyle = "nova" | "vega" | "maia" | "lyra" | "mira"

export type LockedPresetBaseColor =
  | "neutral"
  | "stone"
  | "zinc"
  | "gray"
  | "mauve"
  | "olive"
  | "mist"
  | "taupe"

export type LockedPresetHeading =
  | "inherit"
  | "inter"
  | "noto-sans"
  | "nunito-sans"
  | "figtree"
  | "roboto"
  | "raleway"
  | "dm-sans"
  | "public-sans"
  | "outfit"
  | "jetbrains-mono"
  | "geist"
  | "geist-mono"
  | "lora"
  | "merriweather"
  | "playfair-display"
  | "noto-serif"
  | "roboto-slab"
  | "oxanium"
  | "manrope"
  | "space-grotesk"
  | "montserrat"
  | "ibm-plex-sans"
  | "source-sans-3"
  | "instrument-sans"

export type LockedPresetFont = Exclude<LockedPresetHeading, "inherit">

export type LockedPresetIconLibrary =
  | "lucide"
  | "hugeicons"
  | "tabler"
  | "phosphor"
  | "remixicon"

export type LockedPresetBase = "radix" | "base"

export type LockedPresetMenu = string

export type BrandingEditableField =
  | "theme"
  | "chartColor"
  | "radius"
  | "menuAccent"

export type BrandAssetField =
  | "brandDisplayName"
  | "logoUrl"
  | "logoDarkUrl"
  | "faviconUrl"
  | "loginBackgroundUrl"

export interface AppPreset {
  appKey: AppKey
  version: string
  label: string
  locked: {
    style: LockedPresetStyle
    baseColor: LockedPresetBaseColor
    heading: LockedPresetHeading
    font: LockedPresetFont
    iconLibrary: LockedPresetIconLibrary
    menu: LockedPresetMenu
    base: LockedPresetBase
    rtl: boolean
  }
  runtimeDefaults: {
    theme: ThemeName
    chartColor: ThemeName
    radius: RadiusName
    menuAccent: MenuAccentName
  }
}

export interface RuntimeBrandOverride {
  theme?: ThemeName | null
  chartColor?: ThemeName | null
  radius?: RadiusName | null
  menuAccent?: MenuAccentName | null
}

export interface BrandAssets {
  brandDisplayName?: string | null
  logoUrl?: string | null
  logoDarkUrl?: string | null
  faviconUrl?: string | null
  loginBackgroundUrl?: string | null
}

export interface BrandAssetsDraft extends BrandAssets {}

export interface ResolvedTheme {
  appKey: AppKey
  source: {
    presetVersion: string
    overrideApplied: boolean
  }
  runtime: {
    theme: ThemeName
    chartColor: ThemeName
    radius: RadiusName
    menuAccent: MenuAccentName
  }
  cssVariables: {
    light: Record<string, string>
    dark: Record<string, string>
    inline?: Record<string, string>
  }
}

export interface BrandingCapabilities {
  enterpriseBrandingEnabled: boolean
  canEditRuntimeBranding: boolean
  canEditAssets: boolean
  editableFields: BrandingEditableField[]
}

export interface BrandingSettingsResponse {
  tenantId: string
  appPreset: AppPreset
  capabilities: BrandingCapabilities
  publishedOverride: RuntimeBrandOverride | null
  publishedAssets: BrandAssets | null
  resolvedTheme: ResolvedTheme
}

export interface BrandingDraftState {
  publishedOverride: RuntimeBrandOverride | null
  draftOverride: RuntimeBrandOverride
  publishedAssets: BrandAssets | null
  draftAssets: BrandAssetsDraft
  previewTheme: ResolvedTheme
  isDirty: boolean
  isSaving: boolean
  saveError: string | null
  fieldErrors?: Partial<Record<BrandingEditableField, string>>
  assetErrors?: Partial<Record<BrandAssetField, string>>
}
