"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

export default function NavLinks() {
  const pathname = usePathname()

  const linkClass = (href: string) => {
    const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href)
    return [
      "text-sm font-bold px-2 py-2 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center lg:text-2xl lg:px-5 rounded-md transition-all duration-200",
      isActive
        ? "text-[#E8C23A]"
        : "text-[#EDE6DA] hover:text-btn-background hover:bg-btn-background/[0.08]"
    ].join(" ")
  }

  return (
    <div className="flex items-center gap-1 lg:gap-4">
      <Link href="/" className={linkClass("/")}>
        Play
      </Link>
      <Link href="/attempts" className={linkClass("/attempts")}>
        History
      </Link>
      <Link href="/leaderboard" className={linkClass("/leaderboard")}>
        Leaderboard
      </Link>
    </div>
  )
}
