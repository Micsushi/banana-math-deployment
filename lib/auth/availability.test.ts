import { beforeEach, describe, expect, it, vi } from "vitest"

import { signUp } from "@/app/auth/actions"

import { checkAuthAvailability } from "./availability"

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn()
  const eq = vi.fn(() => ({ maybeSingle }))
  const select = vi.fn(() => ({ eq }))
  const listUsers = vi.fn()
  const signUp = vi.fn()

  const client = {
    auth: {
      signUp,
      admin: {
        listUsers
      }
    },
    from: vi.fn(() => ({ select }))
  }

  return {
    maybeSingle,
    listUsers,
    signUp,
    client,
    createClient: vi.fn(() => client)
  }
})

vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient
}))

vi.mock("next/headers", () => ({
  headers: () => new Headers({ origin: "https://app.example.invalid" })
}))

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url)
  }
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => mocks.client
}))

const targetEmail = "target@example.invalid"

function usersBeyondPageOne() {
  const firstPage = Array.from({ length: 1000 }, (_, index) => ({
    email: `fixture-${index}@example.invalid`
  }))
  mocks.listUsers.mockImplementation(async ({ page }) => ({
    data: {
      users: page === 1 ? firstPage : [{ email: targetEmail }],
      nextPage: page === 1 ? 2 : null,
      lastPage: 2,
      total: 1001
    },
    error: null
  }))
}

function signupForm() {
  const form = new FormData()
  form.set("email", targetEmail)
  form.set("username", "fixture_player")
  form.set("password", "FixturePassword123!")
  return form
}

describe("checkAuthAvailability", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co"
    process.env.SUPABASE_SERVICE_KEY = "service-key"
    delete process.env.SUPABASE_SERVICE_KEY_PROD
    mocks.maybeSingle.mockReset().mockResolvedValue({ data: null, error: null })
    mocks.listUsers.mockReset().mockResolvedValue({
      data: { users: [], nextPage: null, lastPage: 1, total: 0 },
      error: null
    })
    mocks.signUp.mockReset()
  })

  it("reports username and email as unavailable when they already exist", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { id: "user-1" }, error: null })
    mocks.listUsers.mockResolvedValue({
      data: { users: [{ email: "player@example.com" }] },
      error: null
    })

    await expect(
      checkAuthAvailability({ username: "banana_champ", email: "PLAYER@example.com" })
    ).resolves.toEqual({
      username: { available: false },
      email: { available: false }
    })
  })

  it("reports a username available after a successful lookup with no matching row", async () => {
    await expect(checkAuthAvailability({ username: " fixture_player " })).resolves.toEqual({
      username: { available: true }
    })
    expect(mocks.maybeSingle).toHaveBeenCalledTimes(1)
  })

  it("leaves a failed username lookup unknown without discarding the email result", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: new Error("Fixture username provider unavailable")
    })

    await expect(
      checkAuthAvailability({ username: "fixture_player", email: targetEmail })
    ).resolves.toEqual({ email: { available: true } })
    expect(mocks.maybeSingle).toHaveBeenCalledTimes(1)
  })

  it("checks authoritative username uniqueness after the advisory lookup throws", async () => {
    mocks.maybeSingle
      .mockRejectedValueOnce(new Error("Fixture username transport unavailable"))
      .mockResolvedValueOnce({ data: { id: "existing-profile" }, error: null })

    await expect(signUp(signupForm())).rejects.toThrow("Username is already taken.")
    expect(mocks.maybeSingle).toHaveBeenCalledTimes(2)
    expect(mocks.listUsers).toHaveBeenCalledExactlyOnceWith({ page: 1, perPage: 1000 })
    expect(mocks.signUp).not.toHaveBeenCalled()
  })

  it("reports availability when the first page demonstrably covers every user", async () => {
    mocks.listUsers.mockResolvedValue({
      data: {
        users: [{ email: "other@example.invalid" }],
        nextPage: null,
        lastPage: 1,
        total: 1
      },
      error: null
    })

    await expect(checkAuthAvailability({ email: targetEmail })).resolves.toEqual({
      email: { available: true }
    })
  })

  it("leaves an email beyond page one unknown without fetching another page", async () => {
    usersBeyondPageOne()

    await expect(checkAuthAvailability({ email: targetEmail })).resolves.toEqual({})
    expect(mocks.listUsers).toHaveBeenCalledExactlyOnceWith({ page: 1, perPage: 1000 })
  })

  it("leaves an email unknown when the provider omits pagination evidence", async () => {
    mocks.listUsers.mockResolvedValue({
      data: { users: [{ email: "other@example.invalid" }], nextPage: null, lastPage: 0, total: 0 },
      error: null
    })

    await expect(checkAuthAvailability({ email: targetEmail })).resolves.toEqual({})
  })

  it("leaves an email unknown when the advisory provider reports an error", async () => {
    mocks.listUsers.mockResolvedValue({
      data: { users: [] },
      error: new Error("Fixture admin provider unavailable")
    })

    await expect(checkAuthAvailability({ email: targetEmail })).resolves.toEqual({})
  })

  it("defers a duplicate beyond page one to authoritative signup", async () => {
    usersBeyondPageOne()
    mocks.signUp.mockResolvedValue({
      error: { code: "user_already_exists", message: "Fixture duplicate email" }
    })
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      await expect(signUp(signupForm())).rejects.toThrow("Could not authenticate user.")
    } finally {
      log.mockRestore()
    }
    expect(mocks.listUsers).toHaveBeenCalledExactlyOnceWith({ page: 1, perPage: 1000 })
    expect(mocks.signUp).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ email: targetEmail })
    )
  })

  it("continues to authoritative signup when the advisory request throws", async () => {
    mocks.listUsers.mockRejectedValue(new Error("Fixture advisory transport unavailable"))
    mocks.signUp.mockResolvedValue({ error: null })

    await expect(signUp(signupForm())).rejects.toThrow("Check your email to continue signing up.")
    expect(mocks.listUsers).toHaveBeenCalledExactlyOnceWith({ page: 1, perPage: 1000 })
    expect(mocks.signUp).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ email: targetEmail })
    )
  })

  it("uses the production service key when checking the cloud Supabase URL", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://cloud.supabase.co"
    process.env.NEXT_PUBLIC_SUPABASE_CLOUD_URL = "https://cloud.supabase.co"
    process.env.SUPABASE_SERVICE_KEY = "local-service-key"
    process.env.SUPABASE_SERVICE_KEY_PROD = "prod-service-key"

    await checkAuthAvailability({ email: "player@example.com" })

    expect(mocks.createClient).toHaveBeenCalledWith(
      "https://cloud.supabase.co",
      "prod-service-key",
      expect.any(Object)
    )
  })
})
