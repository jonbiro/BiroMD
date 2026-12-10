import { access, readdir, readFile, stat } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import {
  assetCaseId,
  assetStem,
  authorizedIds,
  exportDir,
  loadManifest,
  root,
} from "./gallery-assets.mjs"

const outDir = path.join(root, "out")
const procedureSlugs = [
  "upper-blepharoplasty",
  "lower-blepharoplasty",
  "brow-lift",
  "ptosis-repair",
  "entropion-ectropion-repair",
  "eyelid-cancer-mohs-reconstruction",
  "tearing-blocked-tear-ducts",
  "thyroid-eye-disease",
  "orbital-tumors-trauma",
  "botox",
  "dermal-fillers",
]
const concernSlugs = [
  "droopy-heavy-upper-eyelids",
  "under-eye-bags",
  "constant-watery-eyes",
  "eyelid-turning-in-or-out",
  "eyelid-lesion-mohs-reconstruction",
  "bulging-eyes-thyroid-eye-disease",
  "sudden-eyelid-drooping",
]
const galleryRouteAliases = {
  "eyelid-trauma": "mohs-eyelid-reconstruction",
  "blepharoplasty-frontal-case": "ptosis-repair-frontal-case",
}
const canonicalOrigin = "https://biromd.com"
const canonicalUrl = (route) => new URL(route, canonicalOrigin).toString()
if (!process.env.GALLERY_AUTHORIZED_CASE_IDS?.trim()) {
  console.error(
    "GALLERY_AUTHORIZED_CASE_IDS is required. Set the approved case IDs explicitly " +
      "or run npm run validate:gallery for the full authorized-gallery validation."
  )
  process.exit(1)
}

const manifest = await loadManifest()
const authorized = authorizedIds(manifest)
const routes = [
  "/",
  "/about",
  "/concerns",
  ...concernSlugs.map((slug) => `/concerns/${slug}`),
  "/services",
  "/procedures",
  "/patient-guide",
  ...procedureSlugs.map((slug) => `/procedures/${slug}`),
  "/gallery",
  ...[...authorized].flatMap((id) => [
    `/gallery/${id}`,
    ...(galleryRouteAliases[id] ? [`/gallery/${galleryRouteAliases[id]}`] : []),
  ]),
  "/contact",
  "/locations",
  "/locations/santa-clarita",
  "/locations/westlake-village",
  "/locations/rancho-cucamonga",
  "/locations/burbank",
  "/locations/downtown-los-angeles",
  "/referrals",
  "/privacy",
  "/notice-of-privacy-practices",
  "/accessibility",
  "/content-standards",
]

async function exists(file) {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

function routeCandidates(route) {
  if (route === "/") return [path.join(outDir, "index.html")]
  const clean = route.replace(/^\//, "")
  if (path.extname(clean)) return [path.join(outDir, clean)]
  return [path.join(outDir, `${clean}.html`), path.join(outDir, clean, "index.html")]
}

async function routeFile(route) {
  for (const candidate of routeCandidates(route)) {
    if (await exists(candidate)) return candidate
  }
  throw new Error(`Missing exported route: ${route}`)
}

const routeFiles = new Map()
for (const route of routes) routeFiles.set(route, await routeFile(route))

const htmlFiles = [...new Set(routeFiles.values())]
const html = (
  await Promise.all(htmlFiles.map(async (file) => readFile(file, "utf8")))
).join("\n")

for (const route of routes) {
  const staticHtml = await readFile(routeFiles.get(route), "utf8")
  if (staticHtml.includes("self.__next_f") || /<script[^>]*src="\/_next\//.test(staticHtml)) {
    throw new Error(`Static route still includes Next hydration: ${route}`)
  }
  if (/<meta[^>]+content="[^"]*\bnoindex\b[^"]*"[^>]*>/i.test(staticHtml)) {
    throw new Error(`Unexpected noindex directive on public route: ${route}`)
  }
  if (staticHtml.includes('"availableLanguage"')) {
    throw new Error(`Unsupported availableLanguage schema property on public route: ${route}`)
  }
}

for (const [legacyId, canonicalId] of Object.entries(galleryRouteAliases)) {
  const route = `/gallery/${legacyId}`
  if (!routeFiles.has(route)) continue
  const legacyHtml = await readFile(routeFiles.get(route), "utf8")
  const destination = canonicalUrl(`/gallery/${canonicalId}`)
  if (
    !legacyHtml.includes('http-equiv="refresh"') ||
    !legacyHtml.includes(`url=${destination}`) ||
    !legacyHtml.includes(`href="${destination}"`)
  ) {
    throw new Error(`Legacy gallery route does not redirect to its canonical case: ${route}`)
  }
}

const homepage = await readFile(routeFiles.get("/"), "utf8")
if (!homepage.includes('http-equiv="Content-Security-Policy"')) {
  throw new Error("Static export is missing its Content Security Policy.")
}
if (!homepage.includes('<script src="/site-controls.js" defer=""></script>')) {
  throw new Error("Static export is missing the site interaction controller.")
}
if (!(await exists(path.join(outDir, "CNAME")))) {
  throw new Error("Static export is missing the custom-domain safeguard.")
}
if (!/<a href="https:\/\/biromd\.com\/"[^>]*data-header-brand="true"/.test(homepage)) {
  throw new Error("Header brand must link to the canonical homepage URL.")
}
const legacyServices = await readFile(routeFiles.get("/services"), "utf8")
if (
  !legacyServices.includes('http-equiv="refresh"') ||
  !legacyServices.includes(`url=${canonicalUrl("/procedures")}`) ||
  !legacyServices.includes(`href="${canonicalUrl("/procedures")}"`)
) {
  throw new Error("Legacy services route must redirect and canonicalize to /procedures.")
}
const notFound = await readFile(path.join(outDir, "404.html"), "utf8")
if (!notFound.includes('<a href="https://biromd.com/"')) {
  throw new Error("404 page must link to the canonical homepage URL.")
}

const remainingRuntime = (await readdir(path.join(outDir, "_next", "static", "chunks"))).filter((file) => file.endsWith(".js"))
if (remainingRuntime.length > 0) {
  throw new Error(`Unused Next runtime remains in export: ${remainingRuntime.join(", ")}`)
}

for (const phrase of ["Book Consultation", "Schedule Consultation"]) {
  if (html.includes(phrase)) throw new Error(`Misleading CTA remains: ${phrase}`)
}

for (const phrase of [
  "RequestRequest a Consultation",
  "View AllAll Procedures",
  "Choose an areaFour areas of care",
  "Specialized CareExplore Specialized Care",
]) {
  if (html.includes(phrase)) {
    throw new Error(`Duplicated responsive label remains: ${phrase}`)
  }
}

if (html.includes("/images/dr-biro-portrait.png")) {
  throw new Error("The unoptimized portrait is still referenced by an exported page.")
}
if (await exists(path.join(outDir, "images", "dr-biro-portrait.png"))) {
  throw new Error("The unoptimized portrait was copied into the export.")
}

const portraitDir = path.join(outDir, "images", "portrait")
const portraitFiles = await readdir(portraitDir)
for (const file of portraitFiles) {
  const bytes = (await stat(path.join(portraitDir, file))).size
  if (bytes > 100_000) throw new Error(`Responsive portrait exceeds 100 KB: ${file}`)
}

for (const stem of ["dr-biro-portrait", "dr-biro-about-portrait"]) {
  const files = portraitFiles.filter((file) => file.startsWith(`${stem}-`))
  if (files.length !== 10) {
    throw new Error(`Responsive portrait set is incomplete: ${stem}`)
  }
  const portraitBytes = (
    await Promise.all(files.map((file) => stat(path.join(portraitDir, file))))
  ).reduce((total, file) => total + file.size, 0)
  if (portraitBytes > 320_000) {
    throw new Error(`Responsive portrait set exceeds 320 KB: ${stem} (${portraitBytes})`)
  }
}

const socialCard = path.join(outDir, "images", "biromd-social-card.png")
const socialMetadata = await sharp(socialCard).metadata()
if (socialMetadata.width !== 1200 || socialMetadata.height !== 630) {
  throw new Error("Social sharing image must be exactly 1200x630.")
}

const securityPolicy = await readFile(
  path.join(outDir, ".well-known", "security.txt"),
  "utf8"
)
for (const field of ["Contact:", "Expires:", "Canonical:"]) {
  if (!securityPolicy.includes(field)) {
    throw new Error(`Security disclosure is missing ${field}`)
  }
}

const allowedStems = new Set(
  manifest
    .filter((asset) => !asset.remote && authorized.has(assetCaseId(asset)))
    .map(({ file }) => assetStem(file))
)
let exportedGalleryFiles = []
try {
  exportedGalleryFiles = await readdir(exportDir)
} catch (error) {
  if (error.code !== "ENOENT") throw error
}

for (const file of exportedGalleryFiles) {
  const allowed = [...allowedStems].some(
    (stem) => file === `${stem}.jpg` || file.startsWith(`${stem}-`)
  )
  if (!allowed) throw new Error(`Unauthorized clinical asset exported: ${file}`)
}

for (const asset of manifest.filter((asset) => !asset.remote && authorized.has(assetCaseId(asset)))) {
  const stem = assetStem(asset.file)
  for (const file of [
    asset.file,
    `${stem}-warning.webp`,
    `${stem}-480.avif`,
    `${stem}-480.webp`,
    `${stem}-720.avif`,
    `${stem}-720.webp`,
    `${stem}-960.avif`,
    `${stem}-960.webp`,
    `${stem}-1200.avif`,
    `${stem}-1200.webp`,
  ]) {
    if (!exportedGalleryFiles.includes(file)) {
      throw new Error(`Authorized gallery asset missing from export: ${file}`)
    }
  }
}

const contourBase = "https://contoureyes.com/images/cases/"
const externalUrls = new Map(manifest.filter((asset) => asset.remote && authorized.has(assetCaseId(asset)))
  .map((asset) => [`${contourBase}${assetCaseId(asset)}-1200.webp`, asset]))
for (const asset of manifest.filter((asset) => !asset.remote && !authorized.has(assetCaseId(asset)))) {
  if (html.includes(`/images/cases/${asset.file}`)) {
    throw new Error(`Unauthorized gallery case appears in HTML: ${assetCaseId(asset)}`)
  }
}
for (const match of html.matchAll(/https:\/\/contoureyes\.com\/images\/cases\/[^ "'<>;]+/g)) {
  const [url] = match
  const asset = externalUrls.get(url)
  const before = html.slice(match.index - ' data-clinical-src="'.length, match.index)
  const imageStart = html.lastIndexOf("<", match.index)
  const imageEnd = html.indexOf(">", match.index)
  const imageTag = html.slice(imageStart, imageEnd + 1)
  const deferred = before.endsWith(' data-clinical-src="')
  const visible = before.endsWith(' src="')
  if (!asset || !imageTag.startsWith("<img ") || !imageTag.includes('referrerPolicy="no-referrer"') ||
      (!deferred && (!visible || asset.sensitive))) {
    throw new Error(`Unexpected Contour gallery URL or image visibility: ${url}`)
  }
}
for (const [url, asset] of externalUrls) {
  if (!html.includes(`data-clinical-src="${url}"`) || html.includes(` src="${url}"`) === asset.sensitive) {
    throw new Error(`Contour gallery image does not match its approved visibility: ${url}`)
  }
}

const sitemap = await readFile(path.join(outDir, "sitemap.xml"), "utf8")
if (!sitemap.includes("<lastmod>")) {
  throw new Error("Sitemap entries must include publication or update dates.")
}
const sitemapDates = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(
  (match) => match[1]
)
const buildDateParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).formatToParts(new Date())
const buildDatePart = (type) =>
  buildDateParts.find((part) => part.type === type)?.value ?? ""
const currentBuildDate = `${buildDatePart("year")}-${buildDatePart("month")}-${buildDatePart("day")}`
if (sitemapDates.length === 0 || sitemapDates.some((date) => date !== currentBuildDate)) {
  throw new Error("Sitemap update dates must match the current static build date.")
}
const legacyGalleryRoutes = new Set(
  [...authorized]
    .filter((id) => galleryRouteAliases[id])
    .map((id) => `/gallery/${id}`)
)
for (const route of routes) {
  if (route === "/services" || legacyGalleryRoutes.has(route)) continue
  const expected = new URL(route, "https://biromd.com").toString()
  if (!sitemap.includes(expected)) throw new Error(`Sitemap is missing ${route}`)
}

const internalLinks = new Set()
for (const file of htmlFiles) {
  const currentRoute = [...routeFiles.entries()].find(([, value]) => value === file)?.[0] ?? "/"
  const pageHtml = await readFile(file, "utf8")
  for (const match of pageHtml.matchAll(/href="([^"]+)"/g)) {
    const href = match[1].replaceAll("&amp;", "&")
    if (/^(mailto:|tel:|https?:|#|javascript:)/.test(href)) continue
    const url = new URL(href, `https://biromd.com${currentRoute}`)
    if (url.origin === "https://biromd.com" && !url.pathname.startsWith("/_next/")) {
      internalLinks.add(url.pathname.replace(/\/$/, "") || "/")
    }
  }
}
for (const route of internalLinks) await routeFile(route)

console.log(
  `Verified ${routes.length} routes, ${internalLinks.size} internal destinations, ` +
    `${authorized.size} authorized gallery case(s), and responsive image budgets.`
)
