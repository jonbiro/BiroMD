import { ArrowRight, Images, MapPin } from "lucide-react"
import { siteConfig } from "@/lib/site"

// Compact office directory for the homepage. Keep it short: the homepage has a
// tested word budget, and full details live on /locations.
export function OfficeFinder() {
  return (
    <section
      className="py-7 md:py-9"
      aria-labelledby="office-finder-title"
      data-office-finder
    >
      <div className="site-container px-4 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2
            id="office-finder-title"
            className="text-[2rem] font-semibold leading-none text-primary sm:text-5xl"
          >
            Find Your Office
          </h2>
          <a
            href="/gallery"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-secondary underline-offset-4 hover:underline"
          >
            <Images className="h-4 w-4" aria-hidden="true" />
            Before &amp; After Results
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 md:grid-cols-6 lg:grid-cols-5">
          {siteConfig.offices.map((office, index) => (
            // Five offices: the first fills the phone-landscape row, and at tablet
            // width the rows are two wide cards then three, so none sits alone.
            <li
              key={office.id}
              className={`min-w-0 lg:col-span-1 ${
                index === 0
                  ? "sm:col-span-2 md:col-span-3"
                  : index === 1
                    ? "md:col-span-3"
                    : "md:col-span-2"
              }`}
            >
              <a
                href={`/locations/${office.id}`}
                className="group flex h-full min-h-16 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors hover:border-secondary hover:bg-accent"
              >
                <MapPin className="h-4 w-4 shrink-0 text-secondary" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug text-primary">{office.name}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">
                    {office.practiceName}
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-secondary transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
