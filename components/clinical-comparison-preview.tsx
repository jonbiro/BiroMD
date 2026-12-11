import { ClinicalCaseImage } from "@/components/clinical-case-image"
import type { GalleryCaseImage } from "@/lib/gallery-cases"
import { cn } from "@/lib/utils"

function ComparisonBadge({ children }: { children: string }) {
  return (
    <span
      data-comparison-badge
      aria-hidden="true"
      className="absolute left-3 top-3 z-10 rounded-full bg-slate-950/88 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white shadow-sm"
    >
      {children}
    </span>
  )
}

export function ClinicalComparisonPreview({
  image,
  sizes,
  fullSizes,
  deferred = false,
  cropToEyes = false,
  className,
}: {
  image: GalleryCaseImage
  sizes: string
  fullSizes?: string
  deferred?: boolean
  /** Frame each half on the eyelids; for thumbnails only. */
  cropToEyes?: boolean
  className?: string
}) {
  if (image.comparisonLayout === "vertical") {
    const beforeAlt = image.alt.replace(/^Before and after/i, "Before")
    const afterAlt = image.alt.replace(/^Before and after/i, "After")
    const focus = cropToEyes ? image.eyeFocus : undefined
    // Each half is a 1.6:1 band; the share of the full image height it shows.
    const bandShare = image.width / 1.6 / image.height
    // Centre the band on the eyes, but keep it inside its own half of the
    // stacked photograph so the other photograph never shows.
    const positionFor = (eyeY: number, half: "before" | "after") => {
      const margin = 0.012
      const minTop = half === "before" ? 0 : 0.5 + margin
      const maxTop = (half === "before" ? 0.5 - margin : 1) - bandShare
      const top = Math.min(maxTop, Math.max(minTop, eyeY - bandShare / 2))
      return `50% ${((top / (1 - bandShare)) * 100).toFixed(1)}%`
    }

    return (
      <div
        className={cn(
          "grid w-full grid-cols-2 overflow-hidden bg-accent/45",
          className
        )}
        style={{ aspectRatio: focus ? "3.2 / 1" : `${image.width * 4} / ${image.height}` }}
        data-comparison-crop={focus ? "eyes" : undefined}
        role="img"
        aria-label={`${image.alt}. Before photograph on the left and after photograph on the right.`}
        data-comparison-preview
        data-comparison-layout="side-by-side"
      >
        <div className="relative min-w-0 overflow-hidden border-r-2 border-card">
          <ClinicalCaseImage
            imagePath={image.imagePath}
            alt={beforeAlt}
            width={image.width}
            height={image.height}
            sizes={sizes}
            deferred={deferred}
            className="h-full w-full object-cover object-top"
            imageStyle={focus ? { objectPosition: positionFor(focus.before, "before") } : undefined}
          />
          <ComparisonBadge>Before</ComparisonBadge>
        </div>
        <div className="relative min-w-0 overflow-hidden">
          <ClinicalCaseImage
            imagePath={image.imagePath}
            alt={afterAlt}
            width={image.width}
            height={image.height}
            sizes={sizes}
            deferred={deferred}
            className="h-full w-full object-cover object-bottom"
            imageStyle={focus ? { objectPosition: positionFor(focus.after, "after") } : undefined}
          />
          <ComparisonBadge>After</ComparisonBadge>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden bg-accent/45",
        className
      )}
      style={{ aspectRatio: `${image.width} / ${image.height}` }}
      data-comparison-preview
      data-comparison-layout="side-by-side"
    >
      <ClinicalCaseImage
        imagePath={image.imagePath}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes={fullSizes ?? sizes}
        deferred={deferred}
        className="h-full w-full object-contain"
      />
      <div className="pointer-events-none absolute inset-3 z-10 text-[0.68rem] font-bold uppercase tracking-[0.14em]">
        <span data-comparison-badge className="absolute left-0 top-0 rounded-full bg-slate-950/88 px-3 py-1.5 text-white shadow-sm">
          Before
        </span>
        <span data-comparison-badge className="absolute right-0 top-0 rounded-full bg-slate-950/88 px-3 py-1.5 text-white shadow-sm">
          After
        </span>
      </div>
    </div>
  )
}
