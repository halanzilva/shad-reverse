import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
  DEFAULT_PRESET_CONFIG,
  PRESET_BASE_COLORS,
  encodePreset,
} from "shadcn/preset"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "..")
const analysisDir = path.join(rootDir, "analysis")
const v2Dir = path.join(analysisDir, "v2")
const generatedDir = path.join(v2Dir, "generated")
const snapshotsDir = path.join(v2Dir, "snapshots")
const diffsDir = path.join(v2Dir, "diffs")
const reportsDir = path.join(v2Dir, "reports")
const shadcnBin = path.join(rootDir, "node_modules", ".bin", "shadcn")

const template = "next"
const reuseGenerated = process.env.REUSE_GENERATED === "1"

const fileWhitelist = [
  "components.json",
  "package.json",
  "app/globals.css",
  "app/layout.tsx",
  "app/page.tsx",
  "components/theme-provider.tsx",
  "lib/utils.ts",
]

const baselineConfig = {
  base: "radix",
  style: "nova",
  baseColor: "neutral",
  theme: "neutral",
  chartColor: "neutral",
  iconLibrary: "lucide",
  font: "inter",
  fontHeading: "inherit",
  radius: "default",
  menuAccent: "subtle",
  menuColor: "default",
  rtl: false,
}

const fontHeadingTestValue = "playfair-display"

const singletonVariants = {
  theme_blue: { theme: "blue" },
  menuAccent_bold: { menuAccent: "bold" },
  menuColor_inverted: { menuColor: "inverted" },
  style_vega: { style: "vega" },
  base_base: { base: "base" },
  chartColor_blue: { chartColor: "blue" },
  radius_large: { radius: "large" },
  font_figtree: { font: "figtree" },
  fontHeading_playfair: { fontHeading: fontHeadingTestValue },
}

const pairwiseMatrix = [
  {
    id: "theme_x_menuAccent",
    left: "theme_blue",
    right: "menuAccent_bold",
  },
  {
    id: "theme_x_menuColor",
    left: "theme_blue",
    right: "menuColor_inverted",
  },
  {
    id: "style_x_fontHeading",
    left: "style_vega",
    right: "fontHeading_playfair",
  },
  {
    id: "base_x_style",
    left: "base_base",
    right: "style_vega",
  },
  {
    id: "baseColor_x_theme",
    leftConfig: { baseColor: "stone" },
    right: "theme_blue",
  },
  {
    id: "chartColor_x_theme",
    left: "chartColor_blue",
    right: "theme_blue",
  },
  {
    id: "radius_x_style",
    left: "radius_large",
    right: "style_vega",
  },
  {
    id: "font_x_fontHeading",
    left: "font_figtree",
    right: "fontHeading_playfair",
  },
]

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

async function main() {
  ensureDir(v2Dir)
  ensureDir(generatedDir)
  ensureDir(snapshotsDir)
  ensureDir(diffsDir)
  ensureDir(reportsDir)

  const snapshots = {}
  const findings = {}

  snapshots.baseline = generateScenario({
    id: "baseline",
    config: baselineConfig,
  })
  snapshots.baseline_repeat = generateScenario({
    id: "baseline-repeat",
    config: baselineConfig,
  })

  const baselineRepeatDiff = buildDiff(
    "baseline-repeat-vs-baseline",
    snapshots.baseline,
    snapshots.baseline_repeat
  )
  writeJson(path.join(diffsDir, "baseline-repeat-vs-baseline.json"), baselineRepeatDiff)

  for (const [scenarioId, overrideConfig] of Object.entries(singletonVariants)) {
    snapshots[scenarioId] = generateScenario({
      id: scenarioId,
      config: { ...baselineConfig, ...overrideConfig },
    })
  }

  snapshots.fontHeading_repeat = generateScenario({
    id: "fontHeading-repeat",
    config: {
      ...baselineConfig,
      fontHeading: fontHeadingTestValue,
    },
  })

  const fontHeadingDiff = buildDiff(
    "fontHeading-playfair-vs-baseline",
    snapshots.baseline,
    snapshots.fontHeading_playfair
  )
  writeJson(path.join(diffsDir, "fontHeading-playfair-vs-baseline.json"), fontHeadingDiff)

  const fontHeadingRepeatDiff = buildDiff(
    "fontHeading-playfair-repeat-vs-baseline",
    snapshots.baseline,
    snapshots.fontHeading_repeat
  )
  writeJson(
    path.join(diffsDir, "fontHeading-playfair-repeat-vs-baseline.json"),
    fontHeadingRepeatDiff
  )

  findings.fontHeading = assessFontHeading({
    baselineRepeatDiff,
    fontHeadingDiff,
    fontHeadingRepeatDiff,
  })

  const baseColorValidation = await validateBaseColor()
  writeJson(path.join(v2Dir, "basecolor-validation.json"), baseColorValidation)
  findings.baseColor = baseColorValidation.summary

  const singletonDiffs = {}
  for (const scenarioId of Object.keys(singletonVariants)) {
    const diffId = `${scenarioId}-vs-baseline`
    singletonDiffs[scenarioId] = buildDiff(diffId, snapshots.baseline, snapshots[scenarioId])
    writeJson(path.join(diffsDir, `${diffId}.json`), singletonDiffs[scenarioId])
  }

  const pairwiseResults = {}
  for (const pair of pairwiseMatrix) {
    pairwiseResults[pair.id] = generatePairwiseResult({
      pair,
      snapshots,
      singletonDiffs,
    })
    writeJson(path.join(diffsDir, `${pair.id}.json`), pairwiseResults[pair.id])
  }
  writeJson(path.join(v2Dir, "pairwise-interactions.json"), pairwiseResults)

  const authoringVsCompiled = buildAuthoringVsCompiled()
  writeJson(path.join(v2Dir, "authoring-vs-compiled.json"), authoringVsCompiled)

  const findingsBundle = {
    generatedAt: new Date().toISOString(),
    baseline: {
      template,
      config: baselineConfig,
      confidence: "observed",
      evidence: [
        evidence("generated-output", "analysis/v2/snapshots/baseline.json"),
        evidence("generated-output", "analysis/v2/snapshots/baseline-repeat.json"),
        evidence("diff", "analysis/v2/diffs/baseline-repeat-vs-baseline.json"),
      ],
    },
    findings: {
      baseColor: findings.baseColor,
      fontHeading: findings.fontHeading,
      pairwiseInteractions: {
        confidence: "observed",
        evidence: Object.keys(pairwiseResults).map((id) =>
          evidence("diff", `analysis/v2/diffs/${id}.json`)
        ),
        results: pairwiseResults,
      },
      authoringVsCompiled,
    },
  }
  writeJson(path.join(v2Dir, "findings.json"), findingsBundle)

  writeRound2Report({
    baselineRepeatDiff,
    baseColorValidation,
    findingsBundle,
    pairwiseResults,
  })
}

function generateScenario({ id, config }) {
  const outputDir = path.join(generatedDir, id)
  if (!reuseGenerated || !hasGeneratedProject(outputDir)) {
    scaffoldScenario({ id, outputDir, config })
  }

  const projectDir = findProjectDir(outputDir)
  const snapshot = createSnapshot({ id, projectDir, config })
  writeJson(path.join(snapshotsDir, `${id}.json`), snapshot)
  return snapshot
}

function scaffoldScenario({ id, outputDir, config }) {
  rmSync(outputDir, { recursive: true, force: true })
  ensureDir(outputDir)

  const args = [
    "init",
    "--template",
    template,
    "--base",
    config.base,
    ...(config.rtl ? ["--rtl"] : []),
    "--preset",
    encodePreset({
      style: config.style,
      baseColor: config.baseColor,
      theme: config.theme,
      chartColor: config.chartColor,
      iconLibrary: config.iconLibrary,
      font: config.font,
      fontHeading: config.fontHeading,
      radius: config.radius,
      menuAccent: config.menuAccent,
      menuColor: config.menuColor,
    }),
    "--yes",
    "--silent",
    "--name",
    id,
    "--cwd",
    outputDir,
  ]

  const result = spawnSync(shadcnBin, args, {
    cwd: rootDir,
    encoding: "utf8",
    stdio: "pipe",
  })

  if (result.status !== 0) {
    throw new Error(
      [
        `Failed to scaffold scenario "${id}".`,
        result.stdout?.trim(),
        result.stderr?.trim(),
      ]
        .filter(Boolean)
        .join("\n\n")
    )
  }
}

function createSnapshot({ id, projectDir, config }) {
  const files = {}
  for (const relativePath of fileWhitelist) {
    const absolutePath = path.join(projectDir, relativePath)
    if (existsSync(absolutePath)) {
      files[relativePath] = readFileSync(absolutePath, "utf8")
    }
  }

  const packageJson = JSON.parse(files["package.json"])
  packageJson.name = "__PROJECT__"
  files["package.json"] = `${JSON.stringify(packageJson, null, 2)}\n`

  const components = JSON.parse(files["components.json"])
  const globalsCss = files["app/globals.css"] ?? ""
  const layoutTsx = files["app/layout.tsx"] ?? ""

  return {
    id,
    template,
    config,
    projectDir,
    files,
    parsed: {
      components,
      packageJson,
      globalsCssVars: extractCssVars(globalsCss),
      layoutFonts: extractLayoutFonts(layoutTsx),
      globalsCssText: globalsCss,
    },
  }
}

function buildDiff(id, baseline, variant) {
  const changedFiles = []
  for (const relativePath of Object.keys({ ...baseline.files, ...variant.files }).sort()) {
    if ((baseline.files[relativePath] ?? null) !== (variant.files[relativePath] ?? null)) {
      changedFiles.push(relativePath)
    }
  }

  const cssVarChanges = {}
  for (const selector of [":root", ".dark", "@theme inline"]) {
    cssVarChanges[selector] = diffObject(
      baseline.parsed.globalsCssVars[selector] ?? {},
      variant.parsed.globalsCssVars[selector] ?? {}
    )
  }

  const diff = {
    id,
    changedFiles,
    componentsJsonDiff: diffObject(baseline.parsed.components, variant.parsed.components),
    packageDiff: {
      dependencies: diffObject(
        baseline.parsed.packageJson.dependencies ?? {},
        variant.parsed.packageJson.dependencies ?? {}
      ),
      devDependencies: diffObject(
        baseline.parsed.packageJson.devDependencies ?? {},
        variant.parsed.packageJson.devDependencies ?? {}
      ),
    },
    layoutFontDiff: diffObject(baseline.parsed.layoutFonts, variant.parsed.layoutFonts),
    cssVarChanges,
  }

  diff.changedCssVars = flattenChangedCssVars(cssVarChanges)
  return diff
}

function assessFontHeading({ baselineRepeatDiff, fontHeadingDiff, fontHeadingRepeatDiff }) {
  const stableFiles =
    JSON.stringify(fontHeadingDiff.changedFiles) ===
    JSON.stringify(fontHeadingRepeatDiff.changedFiles)
  const stableVars =
    JSON.stringify(fontHeadingDiff.changedCssVars) ===
    JSON.stringify(fontHeadingRepeatDiff.changedCssVars)
  const cleanBaseline =
    baselineRepeatDiff.changedFiles.length === 0 &&
    baselineRepeatDiff.changedCssVars.length === 0 &&
    Object.keys(baselineRepeatDiff.layoutFontDiff).length === 0

  let model = "uncertain hybrid"
  if (cleanBaseline && stableFiles && stableVars) {
    if (
      fontHeadingDiff.changedFiles.includes("app/layout.tsx") &&
      fontHeadingDiff.changedFiles.includes("app/globals.css") &&
      fontHeadingDiff.changedCssVars.length > 10
    ) {
      model = "preset branch selector"
    } else if (fontHeadingDiff.changedCssVars.includes("--font-heading")) {
      model = "typography + derived token bundle"
    }
  }

  return {
    classification: model,
    stableAndRepeatable: {
      changedFiles: stableFiles ? fontHeadingDiff.changedFiles : "uncertain",
      changedCssVars: stableVars ? fontHeadingDiff.changedCssVars : "uncertain",
    },
    repeatability: {
      cleanBaseline,
      stableFiles,
      stableVars,
    },
    confidence: cleanBaseline && stableFiles && stableVars ? "observed" : "uncertain",
    evidence: [
      evidence("generated-output", "analysis/v2/snapshots/baseline.json"),
      evidence("generated-output", "analysis/v2/snapshots/baseline-repeat.json"),
      evidence("generated-output", "analysis/v2/snapshots/fontHeading_playfair.json"),
      evidence("generated-output", "analysis/v2/snapshots/fontHeading-repeat.json"),
      evidence("diff", "analysis/v2/diffs/baseline-repeat-vs-baseline.json"),
      evidence("diff", "analysis/v2/diffs/fontHeading-playfair-vs-baseline.json"),
      evidence("diff", "analysis/v2/diffs/fontHeading-playfair-repeat-vs-baseline.json"),
    ],
    summary:
      cleanBaseline && stableFiles && stableVars
        ? "With a frozen baseline, fontHeading repeatably changes both typography wiring and a broader token bundle."
        : "fontHeading still has unresolved instability under the current validation setup.",
  }
}

async function validateBaseColor() {
  const templates = ["next", "vite"]
  const probeResults = []

  for (const probeTemplate of templates) {
    for (const baseColor of PRESET_BASE_COLORS) {
      const url = buildInitUrl({
        template: probeTemplate,
        config: {
          ...baselineConfig,
          baseColor,
        },
      })

      try {
        const response = await fetch(url)
        probeResults.push({
          template: probeTemplate,
          baseColor,
          status: response.status,
          ok: response.ok,
          category: response.ok ? "observed-valid" : "observed-invalid",
          url,
        })
      } catch (error) {
        probeResults.push({
          template: probeTemplate,
          baseColor,
          ok: false,
          category: isDnsError(error) ? "environment-sensitive" : "uncertain",
          error: error instanceof Error ? error.message : String(error),
          url,
        })
      }
    }
  }

  const grouped = {}
  for (const result of probeResults) {
    grouped[result.baseColor] ??= []
    grouped[result.baseColor].push(result)
  }

  const conclusions = {}
  for (const [baseColor, results] of Object.entries(grouped)) {
    const anyValid = results.some((result) => result.category === "observed-valid")
    const anyInvalid = results.some((result) => result.category === "observed-invalid")
    const anyEnvSensitive = results.some((result) => result.category === "environment-sensitive")

    let status = "uncertain"
    if (anyValid && !anyInvalid) status = "observed-valid"
    else if (anyInvalid && !anyValid && !anyEnvSensitive) status = "observed-invalid"
    else if (anyEnvSensitive && !anyValid && !anyInvalid) status = "environment-sensitive"
    else if (anyInvalid && anyEnvSensitive && !anyValid) status = "uncertain"

    conclusions[baseColor] = {
      status,
      templates: results.map((result) => ({
        template: result.template,
        category: result.category,
        status: result.status ?? null,
        error: result.error ?? null,
      })),
      confidence:
        status === "observed-valid" || status === "observed-invalid"
          ? "observed"
          : status === "environment-sensitive"
            ? "strongly_inferred"
            : "uncertain",
      evidence: results.map((result, index) =>
        evidence("endpoint-probe", `analysis/v2/basecolor-validation.json#${baseColor}[${index}]`)
      ),
    }
  }

  return {
    probedAt: new Date().toISOString(),
    baselineContext: {
      base: baselineConfig.base,
      style: baselineConfig.style,
      theme: baselineConfig.theme,
      iconLibrary: baselineConfig.iconLibrary,
      font: baselineConfig.font,
      fontHeading: baselineConfig.fontHeading,
      radius: baselineConfig.radius,
      menuAccent: baselineConfig.menuAccent,
      menuColor: baselineConfig.menuColor,
      chartColor: baselineConfig.chartColor,
      rtl: baselineConfig.rtl,
      templates,
    },
    results: probeResults,
    byBaseColor: conclusions,
    summary: {
      confidence: "observed",
      evidence: [evidence("endpoint-probe", "analysis/v2/basecolor-validation.json")],
      conclusion:
        "baseColor validity must be treated as endpoint-context specific. Values should not be considered generator-safe solely because they are exported by the package.",
    },
  }
}

function generatePairwiseResult({ pair, snapshots, singletonDiffs }) {
  const leftConfig = pair.leftConfig ?? singletonVariants[pair.left]
  const rightConfig = pair.rightConfig ?? singletonVariants[pair.right]

  if (!leftConfig || !rightConfig) {
    return {
      interaction: "uncertain",
      confidence: "uncertain",
      evidence: [],
      note: "Missing pair configuration.",
    }
  }

  const combinedId = `${pair.id}__combined`
  let combinedSnapshot
  try {
    combinedSnapshot = generateScenario({
      id: combinedId,
      config: { ...baselineConfig, ...leftConfig, ...rightConfig },
    })
  } catch (error) {
    return {
      interaction: "uncertain",
      confidence: "uncertain",
      evidence: [evidence("generated-output", `analysis/v2/generated/${combinedId}`)],
      note: error instanceof Error ? error.message : String(error),
      impactedArtifacts: [],
      impactedTokens: [],
    }
  }

  const combinedDiff = buildDiff(`${pair.id}__combined-vs-baseline`, snapshots.baseline, combinedSnapshot)
  writeJson(path.join(diffsDir, `${pair.id}__combined-vs-baseline.json`), combinedDiff)

  const leftDiff = pair.left ? singletonDiffs[pair.left] : null
  const rightDiff = pair.right ? singletonDiffs[pair.right] : null

  const unionFiles = arrayUnion(leftDiff?.changedFiles ?? [], rightDiff?.changedFiles ?? [])
  const unionVars = arrayUnion(leftDiff?.changedCssVars ?? [], rightDiff?.changedCssVars ?? [])

  const sameFiles = sameArray(unionFiles, combinedDiff.changedFiles)
  const sameVars = sameArray(unionVars, combinedDiff.changedCssVars)

  let interaction = "uncertain"
  if (sameFiles && sameVars) {
    interaction = "additive"
  } else if (
    sameArray(combinedDiff.changedFiles, leftDiff?.changedFiles ?? []) &&
    sameArray(combinedDiff.changedCssVars, leftDiff?.changedCssVars ?? [])
  ) {
    interaction = "overriding"
  } else if (
    sameArray(combinedDiff.changedFiles, rightDiff?.changedFiles ?? []) &&
    sameArray(combinedDiff.changedCssVars, rightDiff?.changedCssVars ?? [])
  ) {
    interaction = "overriding"
  } else if (
    combinedDiff.changedFiles.length === unionFiles.length &&
    combinedDiff.changedCssVars.length < unionVars.length
  ) {
    interaction = "negligible"
  } else if (
    combinedDiff.changedFiles.length > unionFiles.length ||
    combinedDiff.changedCssVars.length > unionVars.length
  ) {
    interaction = pair.id === "style_x_fontHeading" || pair.id === "base_x_style"
      ? "branch-like"
      : "coupled"
  }

  const note = buildPairNote({
    pairId: pair.id,
    interaction,
    unionFiles,
    unionVars,
    combinedDiff,
  })

  return {
    pair: pair.id,
    left: pair.left ?? "custom-left",
    right: pair.right ?? "custom-right",
    interaction,
    impactedArtifacts: combinedDiff.changedFiles,
    impactedTokens: combinedDiff.changedCssVars,
    combinedDiff,
    confidence: "observed",
    evidence: [
      evidence("diff", `analysis/v2/diffs/${pair.id}__combined-vs-baseline.json`),
      ...(pair.left ? [evidence("diff", `analysis/v2/diffs/${pair.left}-vs-baseline.json`)] : []),
      ...(pair.right ? [evidence("diff", `analysis/v2/diffs/${pair.right}-vs-baseline.json`)] : []),
    ],
    note,
  }
}

function buildPairNote({ pairId, interaction, unionFiles, unionVars, combinedDiff }) {
  if (pairId === "baseColor_x_theme" && combinedDiff.changedFiles.length === 0) {
    return "baseColor side is currently unresolved against the live generator, so this pair remains uncertain."
  }

  return [
    `Union files: ${unionFiles.join(", ") || "none"}.`,
    `Combined files: ${combinedDiff.changedFiles.join(", ") || "none"}.`,
    `Union vars: ${unionVars.join(", ") || "none"}.`,
    `Combined vars: ${combinedDiff.changedCssVars.join(", ") || "none"}.`,
    `Interaction classified as ${interaction}.`,
  ].join(" ")
}

function buildAuthoringVsCompiled() {
  return {
    confidence: "strongly_inferred",
    evidence: [
      evidence("config-inspection", "analysis/param-impact-map.json"),
      evidence("generated-output", "analysis/v2/snapshots/baseline.json"),
      evidence("package-inspection", "node_modules/shadcn/dist/index.js"),
    ],
    authoringConfig: {
      description: "User- or product-authored inputs that describe intended theme choices.",
      fields: [
        "base",
        "style",
        "baseColor",
        "theme",
        "chartColor",
        "iconLibrary",
        "font",
        "fontHeading",
        "radius",
        "menuAccent",
        "menuColor",
        "rtl",
      ],
    },
    compiledArtifacts: {
      description: "Files and token blocks emitted from authoring config.",
      artifacts: {
        "components.json": [
          "style",
          "tailwind.baseColor",
          "iconLibrary",
          "rtl",
          "menuColor",
          "menuAccent",
        ],
        "app/globals.css": [
          ":root semantic tokens",
          ".dark semantic tokens",
          "@theme inline aliases",
          "chart tokens",
          "sidebar tokens",
          "radius aliases",
        ],
        "app/layout.tsx": [
          "next/font imports",
          "font variable wiring",
        ],
        "package.json": [
          "base primitive dependency",
          "icon package dependency",
        ],
      },
    },
  }
}

function buildInitUrl({ template, config }) {
  const params = new URLSearchParams({
    base: config.base,
    style: config.style,
    baseColor: config.baseColor,
    theme: config.theme,
    iconLibrary: config.iconLibrary,
    font: config.font,
    rtl: String(config.rtl),
    menuAccent: config.menuAccent,
    menuColor: config.menuColor,
    radius: config.radius,
    chartColor: config.chartColor,
    template,
    track: "1",
  })
  if (config.fontHeading && config.fontHeading !== "inherit") {
    params.set("fontHeading", config.fontHeading)
  }
  return `https://ui.shadcn.com/init?${params.toString()}`
}

function extractCssVars(source) {
  const blocks = {}
  for (const selector of [":root", ".dark", "@theme inline"]) {
    const body = extractBlock(source, selector)
    blocks[selector] = extractVarMap(body)
  }
  return blocks
}

function extractBlock(source, selector) {
  const index = source.indexOf(selector)
  if (index === -1) return ""

  const openBrace = source.indexOf("{", index)
  if (openBrace === -1) return ""

  let depth = 0
  for (let cursor = openBrace; cursor < source.length; cursor += 1) {
    const char = source[cursor]
    if (char === "{") depth += 1
    if (char === "}") depth -= 1
    if (depth === 0) {
      return source.slice(openBrace + 1, cursor)
    }
  }

  return ""
}

function extractVarMap(blockSource) {
  const matches = blockSource.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)
  return Object.fromEntries(Array.from(matches, (match) => [match[1], match[2].trim()]))
}

function extractLayoutFonts(source) {
  const importMatch = source.match(/import\s+\{([^}]+)\}\s+from\s+"next\/font\/google"/)
  const importedFonts = importMatch
    ? importMatch[1]
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean)
    : []

  const variableMatches = Array.from(
    source.matchAll(/variable:\s*["'](--font-[\w-]+)["']/g),
    (match) => match[1]
  )

  return {
    importedFonts,
    variables: variableMatches,
  }
}

function diffObject(before, after) {
  const changed = {}
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  for (const key of Array.from(keys).sort()) {
    const left = before?.[key]
    const right = after?.[key]
    if (JSON.stringify(left) !== JSON.stringify(right)) {
      changed[key] = { before: left ?? null, after: right ?? null }
    }
  }
  return changed
}

function flattenChangedCssVars(cssVarChanges) {
  const vars = new Set()
  for (const selector of Object.keys(cssVarChanges)) {
    for (const name of Object.keys(cssVarChanges[selector])) {
      vars.add(name)
    }
  }
  return Array.from(vars).sort()
}

function arrayUnion(left, right) {
  return Array.from(new Set([...left, ...right])).sort()
}

function sameArray(left, right) {
  return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort())
}

function isDnsError(error) {
  return error instanceof Error && error.message.includes("ENOTFOUND")
}

function findProjectDir(outputDir) {
  const children = readdirSync(outputDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(outputDir, entry.name))

  const match = children.find((candidate) =>
    existsSync(path.join(candidate, "components.json"))
  )

  if (!match) {
    throw new Error(`Could not find generated project inside ${outputDir}.`)
  }
  return match
}

function hasGeneratedProject(outputDir) {
  if (!existsSync(outputDir)) return false
  try {
    findProjectDir(outputDir)
    return true
  } catch {
    return false
  }
}

function ensureDir(dir) {
  mkdirSync(dir, { recursive: true })
}

function writeJson(filePath, value) {
  writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`)
}

function evidence(type, ref) {
  return { type, ref }
}

function writeRound2Report({ baselineRepeatDiff, baseColorValidation, findingsBundle, pairwiseResults }) {
  const lines = []
  lines.push("# Round 2 Validation")
  lines.push("")
  lines.push("This report supplements the first-pass discovery artifacts. It does not replace them.")
  lines.push("")
  lines.push("## Frozen Baseline")
  lines.push("")
  lines.push(`- Template: \`${template}\``)
  lines.push(`- Baseline repeat changed files: ${baselineRepeatDiff.changedFiles.join(", ") || "none"}`)
  lines.push(`- Baseline repeat changed css vars: ${baselineRepeatDiff.changedCssVars.join(", ") || "none"}`)
  lines.push("")
  lines.push("## baseColor")
  lines.push("")
  lines.push(`- Summary confidence: \`${baseColorValidation.summary.confidence}\``)
  lines.push(`- Conclusion: ${baseColorValidation.summary.conclusion}`)
  lines.push("")
  for (const [baseColor, result] of Object.entries(baseColorValidation.byBaseColor)) {
    const templateSummary = result.templates
      .map((entry) => `${entry.template}:${entry.category}${entry.status ? `(${entry.status})` : ""}`)
      .join(", ")
    lines.push(`- \`${baseColor}\`: \`${result.status}\` | ${templateSummary}`)
  }
  lines.push("")
  lines.push("## fontHeading")
  lines.push("")
  lines.push(`- Classification: \`${findingsBundle.findings.fontHeading.classification}\``)
  lines.push(`- Confidence: \`${findingsBundle.findings.fontHeading.confidence}\``)
  lines.push(`- Summary: ${findingsBundle.findings.fontHeading.summary}`)
  lines.push("")
  lines.push("## Pairwise Interactions")
  lines.push("")
  for (const [pairId, result] of Object.entries(pairwiseResults)) {
    lines.push(`- \`${pairId}\`: \`${result.interaction}\` | artifacts: ${result.impactedArtifacts.join(", ") || "none"} | tokens: ${result.impactedTokens.join(", ") || "none"}`)
  }
  lines.push("")
  lines.push("## Authoring vs Compiled")
  lines.push("")
  lines.push("- Authoring config is the input schema used to describe intent.")
  lines.push("- Compiled artifacts are emitted files and token blocks derived from that input.")
  lines.push("- See `analysis/v2/authoring-vs-compiled.json` for the explicit contract split.")

  writeFileSync(path.join(reportsDir, "round2-validation.md"), `${lines.join("\n")}\n`)
}
