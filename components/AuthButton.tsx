import Link from "next/link"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"

const TEXT_CLASS =
  "text-[#EDE6DA] hover:text-btn-background hover:bg-btn-background/[0.05] transition-all duration-200 min-w-0 truncate text-sm font-bold px-3 py-3 rounded-md lg:text-2xl lg:px-8"

export default async function AuthButton() {
  const supabase = await createClient()

  const {
    data: { user }
  } = await supabase.auth.getUser()

  // Fetch profile if the user is logged in
  const { data: profile } = user
    ? await supabase.from("profiles").select("display_name").eq("id", user.id).single()
    : { data: null }

  const signOut = async () => {
    "use server"

    const supabase = await createClient()
    await supabase.auth.signOut()
    return redirect("/")
  }

  return user ? (
    <div className="flex min-w-0 items-center gap-2">
      <Link href="/protected" className={TEXT_CLASS}>
        {profile?.display_name ?? user.email}
      </Link>
      <form action={signOut}>
        <button className="bg-[#5C1A1A] hover:bg-[#7A2323] transition-colors rounded-md min-h-11 text-sm px-3 py-2 text-[#EDE6DA] font-bold lg:min-h-0 lg:text-2xl lg:px-6 lg:ml-2">
          Logout
        </button>
      </form>
    </div>
  ) : (
    <Link
      href="/login"
      className="bg-btn-background hover:bg-btn-background-hover rounded-md px-3 py-2 text-sm text-black font-bold max-lg:inline-flex max-lg:min-h-11 max-lg:items-center lg:px-6 lg:text-2xl"
    >
      Login
    </Link>
  )
}
