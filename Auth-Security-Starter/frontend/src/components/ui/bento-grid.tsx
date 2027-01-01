import { type ComponentPropsWithoutRef, type ReactNode } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { MagicCard } from "@/components/ui/magic-card"

interface BentoGridProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode
  className?: string
}

interface BentoCardProps extends ComponentPropsWithoutRef<"div"> {
  /** The heading title of the card. */
  name: string
  /** Additional CSS classes for sizing and placement. */
  className?: string
  /** Background visual rendered behind the card content. */
  background?: ReactNode
  /** Icon component rendered above the title. */
  Icon: React.ElementType
  /** Supporting copy displayed below the title. */
  description: string
  /** Destination URL for the call-to-action link. */
  href: string
  /** Label for the call-to-action link. */
  cta: string
  /** Optional short tag shown next to the icon. */
  tag?: string
}

const BentoGrid = ({ children, className, ...props }: BentoGridProps) => {
  return (
    <div
      className={cn(
        "grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href,
  cta,
  tag,
  ...props
}: BentoCardProps) => (
  <div className={cn("h-full", className)} {...props}>
    <MagicCard
      className="h-full rounded-2xl transition-shadow focus-within:ring-2 focus-within:ring-sky-400/40"
      gradientColor="#38bdf8"
      gradientOpacity={0.09}
      gradientSize={260}
      gradientFrom="#38bdf8"
      gradientTo="#34d399"
    >
      <div className="relative flex h-full flex-col p-6">
        {background && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            {background}
          </div>
        )}
        <div className="relative z-10 flex h-full flex-col">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="icon-chip size-11 rounded-xl">
              <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
            </div>
            {tag && <span className="badge">{tag}</span>}
          </div>
          <h3 className="mb-2.5 text-lg font-semibold tracking-tight text-[var(--text)]">{name}</h3>
          <p className="mb-6 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
          <div className="mt-auto">
            <Link
              href={href}
              className="group/cta inline-flex items-center gap-1.5 text-sm font-semibold text-[#7dd3fc] after:absolute after:inset-0 after:content-[''] hover:text-sky-200 focus-visible:outline-none"
            >
              {cta}
              <span className="sr-only"> — {name}</span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 transition-transform duration-200 group-hover/cta:translate-x-1 motion-reduce:transition-none"
              />
            </Link>
          </div>
        </div>
      </div>
    </MagicCard>
  </div>
)

export { BentoCard, BentoGrid }
