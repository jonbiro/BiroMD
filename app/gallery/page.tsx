import type { Metadata } from "next"
import { pageMetadata } from "@/lib/site"
import { getPublishedGalleryCases } from "@/lib/gallery-cases"
import { PageIntro } from "@/components/page-intro"
import { GalleryView } from "./gallery-view"

export const metadata: Metadata = pageMetadata({
  title: "Blepharoplasty Before & After | Los Angeles",
  description:
    "Authorized before-and-after cases of eyelid surgery and reconstructive oculoplastic procedures by Dr. Nicolas Biro. Individual results vary.",
  path: "/gallery",
})

export default function GalleryPage() {
  const publishedCases = getPublishedGalleryCases()

  return (
    <div className="page-stack">
      <PageIntro
        eyebrow="Clinical Results"
        title="Before-and-After Results"
        description="Browse authorized cosmetic and reconstructive cases. Sensitive clinical images stay covered and do not load unless you choose to view them; lighting, angle, healing, and individual results vary."
        compact
      />
      <div className="site-container px-4 md:px-6">
        <GalleryView cases={publishedCases} />
      </div>
    </div>
  )
}
