import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AuthAvailabilityField } from "./AuthAvailabilityField"

const fetchMock = vi.fn<typeof fetch>()

function renderAvailabilityField(kind: "email" | "username" = "email") {
  const label = kind === "email" ? "Email" : "Username"
  render(
    <AuthAvailabilityField
      name={kind}
      label={label}
      availabilityKind={kind}
      unavailableMessage={`That ${kind} is already taken`}
      type={kind === "email" ? "email" : "text"}
    />
  )
  const input = screen.getByLabelText(label)
  fireEvent.focus(input)
  return input
}

function changeEmail(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

function respond(available: boolean) {
  return new Response(JSON.stringify({ email: { available } }))
}

function delayResponse() {
  let deliver!: (response: Response) => void
  fetchMock.mockReturnValueOnce(
    new Promise<Response>((resolve) => {
      deliver = resolve
    })
  )
  return deliver
}

async function advanceTime(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe("AuthAvailabilityField", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    fetchMock.mockReset().mockImplementation(async () => respond(true))
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("checks immediately on blur and cancels the pending debounce", async () => {
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")

    await advanceTime(4999)
    expect(fetchMock).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(fetchMock).toHaveBeenCalledWith("/auth/availability?email=first%40example.test")

    await advanceTime(5000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("shares a pending debounce check and reuses its result on subsequent blurs", async () => {
    const deliver = delayResponse()
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")

    await advanceTime(5000)
    expect(screen.getByText("Checking availability...")).toBeVisible()
    fireEvent.blur(input)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await act(async () => deliver(respond(false)))
    expect(screen.getByText("That email is already taken")).toBeVisible()
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("ignores an old result even before the edited value starts checking", async () => {
    const deliver = delayResponse()
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")
    fireEvent.blur(input)
    fireEvent.focus(input)
    changeEmail(input, "second@example.test")

    await act(async () => deliver(respond(false)))
    expect(screen.queryByText("That email is already taken")).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await advanceTime(5000)
    expect(fetchMock).toHaveBeenLastCalledWith("/auth/availability?email=second%40example.test")
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("uses the newest result when two edited values finish out of order", async () => {
    const deliverOlder = delayResponse()
    const deliverNewer = delayResponse()
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")
    fireEvent.blur(input)
    changeEmail(input, "second@example.test")
    fireEvent.blur(input)

    await act(async () => deliverNewer(respond(false)))
    await act(async () => deliverOlder(respond(true)))

    expect(screen.getByText("That email is already taken")).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("shows local validation and skips the request for an invalid edited email", async () => {
    const deliver = delayResponse()
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")
    fireEvent.blur(input)
    fireEvent.focus(input)
    changeEmail(input, "incomplete")

    await act(async () => deliver(respond(false)))
    const message = screen.getByText("Valid email format")
    expect(message).toBeVisible()
    expect(message.closest("ul")?.parentElement).toHaveClass("absolute", "left-full")
    expect(screen.queryByText("That email is already taken")).not.toBeInTheDocument()

    fireEvent.blur(input)
    await advanceTime(5000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each(["email", "username"] as const)(
    "%s availability can be retried after an empty response",
    async (kind) => {
      fetchMock
        .mockResolvedValueOnce(new Response("{}"))
        .mockResolvedValueOnce(new Response(JSON.stringify({ [kind]: { available: false } })))
      const input = renderAvailabilityField(kind)
      fireEvent.change(input, {
        target: { value: kind === "email" ? "first@example.test" : "first" }
      })

      await act(async () => {
        fireEvent.blur(input)
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(screen.queryByText("Checking availability...")).not.toBeInTheDocument()

      fireEvent.focus(input)
      await act(async () => {
        fireEvent.blur(input)
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(screen.getByText(`That ${kind} is already taken`)).toBeVisible()
    }
  )

  it("can retry an unavailable check on a subsequent blur", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Mock connection interrupted"))
    const input = renderAvailabilityField()
    changeEmail(input, "first@example.test")

    await act(async () => {
      fireEvent.blur(input)
    })
    fireEvent.focus(input)
    fireEvent.blur(input)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    await advanceTime(5000)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
