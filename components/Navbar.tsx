import Image from "next/image"
import Link from "next/link"

import AuthButton from "./AuthButton"
import NavLinks from "./NavLinks"

export default function Navbar() {
  return (
    <nav className="site-navbar w-full flex flex-wrap items-center justify-center gap-2 px-3 py-2 bg-[#12100A] border-b border-[#2C2920] z-50 lg:sticky lg:top-0 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-0 lg:px-10 lg:py-3">
      <div className="flex basis-full justify-center lg:block lg:basis-auto">
        <Link
          href="/"
          className="flex items-center gap-2 max-lg:min-h-11 lg:gap-4 hover:opacity-80 transition-opacity"
        >
          <Image
            src="/sgbanananananana.svg"
            alt=""
            width={40}
            height={40}
            className="rounded-lg max-lg:h-8 max-lg:w-8"
            unoptimized
          />
          <span className="text-xl lg:text-3xl font-black text-white">Banana Math</span>
        </Link>
      </div>

      <NavLinks />

      <div className="flex min-w-0 max-w-full items-center gap-2 text-xl lg:justify-self-end">
        <AuthButton />
      </div>
    </nav>
  )
}
