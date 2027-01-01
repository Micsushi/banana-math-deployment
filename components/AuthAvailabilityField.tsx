"use client"

import { useCallback, useEffect, useRef, useState, type InputHTMLAttributes } from "react"

import { isProfane } from "@/lib/profanity"

type AvailabilityKind = "username" | "email"

type AuthAvailabilityFieldProps = {
  name: string
  label: string
  availabilityKind: AvailabilityKind
  unavailableMessage: string
  type?: string
  placeholder?: string
  className?: string
  props?: InputHTMLAttributes<HTMLInputElement>
}

export function AuthAvailabilityField({
  name,
  label,
  availabilityKind,
  unavailableMessage,
  type = "text",
  placeholder = "",
  className = "w-full rounded-sm px-4 py-3 bg-[#17150F] text-[#EDE6DA] border border-[#2C2920] focus:border-[hsl(50,100%,52%)] focus:outline-none transition-colors",
  props = {}
}: AuthAvailabilityFieldProps) {
  const [value, setValue] = useState("")
  const [availabilityStatus, setAvailabilityStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle")
  const [isFocused, setIsFocused] = useState(false)
  const [touched, setTouched] = useState(false)
  const debounceTimer = useRef<number>()
  const lastCheck = useRef<{ query: string } | null>(null)

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)

  const checkAvailability = useCallback(async () => {
    window.clearTimeout(debounceTimer.current)
    const trimmedValue = value.trim()

    if (
      !trimmedValue ||
      (availabilityKind === "username" && (trimmedValue.length < 3 || isProfane(trimmedValue))) ||
      (availabilityKind === "email" && !isValidEmail(trimmedValue))
    ) {
      return
    }

    const query = new URLSearchParams({ [availabilityKind]: trimmedValue }).toString()
    if (lastCheck.current?.query === query) return

    const check = { query }
    lastCheck.current = check
    setAvailabilityStatus("checking")

    try {
      const response = await fetch(`/auth/availability?${query}`)
      if (!response.ok) throw new Error("Availability check failed")
      const data = await response.json()

      if (lastCheck.current !== check) return
      const isAvailable = data?.[availabilityKind]?.available
      if (typeof isAvailable !== "boolean") throw new Error("Availability result is missing")
      setAvailabilityStatus(isAvailable ? "available" : "taken")
    } catch {
      if (lastCheck.current !== check) return
      lastCheck.current = null
      setAvailabilityStatus("idle")
    }
  }, [availabilityKind, value])

  const getRequirementColor = (fulfilled: boolean, isAvailability: boolean, label: string) => {
    const trimmed = value.trim()

    if (isAvailability) {
      if (availabilityStatus === "taken") return "text-red-300"
      if (availabilityStatus === "checking") return "text-[#5C5750]"
      return "text-[#C8BCAD]"
    }

    if (trimmed === "") {
      if (label.includes("characters") || label.includes("format")) {
        return "text-red-300"
      }
      return "text-[#C8BCAD]"
    }

    return fulfilled ? "text-[#C8BCAD]" : "text-red-300"
  }

  useEffect(() => {
    if (!value.trim()) return

    const timeout = window.setTimeout(() => {
      void checkAvailability()
    }, 5000)
    debounceTimer.current = timeout
    return () => window.clearTimeout(timeout)
  }, [value, checkAvailability])

  const baseChecks = {
    username: [
      { label: "At least 3 characters", fulfilled: value.trim().length >= 3 },
      {
        label: "No inappropriate language",
        fulfilled: value.trim() === "" || !isProfane(value.trim())
      }
    ],
    email: [{ label: "Valid email format", fulfilled: isValidEmail(value.trim()) }]
  }[availabilityKind]

  const checkResults = baseChecks.map((check) => ({
    ...check,
    color: getRequirementColor(check.fulfilled, false, check.label)
  }))

  // Only add the availability check result if it's NOT available (i.e., it's checking or taken)
  if (availabilityStatus === "checking") {
    checkResults.push({
      label: "Checking availability...",
      fulfilled: false,
      color: "text-[#5C5750]"
    })
  } else if (availabilityStatus === "taken") {
    checkResults.push({
      label: unavailableMessage,
      fulfilled: false,
      color: "text-red-300"
    })
  }

  const hasErrors = checkResults.some((check) => check.color === "text-red-300")
  const isVisible = isFocused || (touched && hasErrors)

  return (
    <div className="relative group">
      <div className="flex flex-col gap-2">
        <label
          className="text-sm font-medium text-[#C8BCAD] uppercase tracking-wider"
          htmlFor={name}
        >
          {label}
        </label>
        <input
          id={name}
          className={className}
          name={name}
          type={type}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            setIsFocused(true)
            setTouched(true)
          }}
          onBlur={() => {
            setIsFocused(false)
            void checkAvailability()
          }}
          onChange={(event) => {
            const nextValue = event.target.value
            if (nextValue.trim() !== value.trim()) {
              lastCheck.current = null
              setAvailabilityStatus("idle")
            }
            setValue(nextValue)
            setTouched(true)
          }}
          required
          {...props}
        />
      </div>

      <div
        className={`absolute left-full top-0 ml-6 w-64 p-4 bg-[#211E17] border border-[#2C2920] rounded-sm ${isVisible ? "block" : "hidden"} z-50 shadow-2xl before:content-[''] before:absolute before:top-4 before:-left-2 before:w-4 before:h-4 before:bg-[#211E17] before:border-l before:border-b before:border-[#2C2920] before:rotate-45`}
      >
        <ul className="text-xs list-disc pl-4 space-y-1 relative z-10">
          {checkResults.map((check, index) => (
            <li key={`${name}-check-${index}`} className={check.color}>
              {check.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
