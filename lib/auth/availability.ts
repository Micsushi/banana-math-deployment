import { createClient } from "@supabase/supabase-js"

type AvailabilityInput = {
  username?: string
  email?: string
}

type AvailabilityResult = {
  username?: { available: boolean }
  email?: { available: boolean }
}

const getServiceKey = () => {
  const isCloud = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("supabase.co")

  if (isCloud) {
    return process.env.SUPABASE_SERVICE_KEY_PROD || process.env.SUPABASE_SERVICE_KEY
  }

  return process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_KEY_PROD
}

const createAdminClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = getServiceKey()

  if (!url || !serviceKey) {
    return null
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false }
  })
}

export async function checkAuthAvailability({
  username,
  email
}: AvailabilityInput): Promise<AvailabilityResult> {
  const supabase = createAdminClient()
  const result: AvailabilityResult = {}

  if (!supabase) {
    return result
  }

  const normalizedUsername = username?.trim()
  const normalizedEmail = email?.trim().toLowerCase()

  if (normalizedUsername) {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", normalizedUsername)
        .maybeSingle()

      if (error === null && (data === null || data?.id)) {
        result.username = { available: data === null }
      }
    } catch {
      // Continue with any independent email lookup and leave the username unknown.
    }
  }

  if (normalizedEmail) {
    try {
      const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
      if (error || !Array.isArray(data?.users)) return result

      const exists = data.users.some((user) => user.email?.toLowerCase() === normalizedEmail)
      const complete =
        data.nextPage === null && data.lastPage === 1 && data.total === data.users.length
      if (exists || complete) {
        result.email = { available: !exists }
      }
    } catch {
      // Leave a failed advisory lookup unknown so the signup provider can decide.
    }
  }

  return result
}
