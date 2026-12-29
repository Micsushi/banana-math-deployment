"use client"
import React from "react"

export type Type = "+ − × ÷" | "+ −" | "× ÷" | "+ only" | "− only" | "× only" | "÷ only"

export type Difficulty = "Easy" | "Medium" | "Hard"
export type Mode = "timed" | "question based"

const TYPES: Type[] = ["+ − × ÷", "+ −", "× ÷", "+ only", "− only", "× only", "÷ only"]
const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"]
const SECONDS_OPTIONS = [15, 30, 60, 120]
const QUESTIONS_OPTIONS = [10, 20, 50, 100]

type ControlBarProps = {
  selectedType: Type
  onTypeChange: (t: Type) => void
  selectedDifficulty: Difficulty
  onDifficultyChange: (d: Difficulty) => void
  selectedLength: number
  onLengthChange: (length: number) => void
  selectedMode: Mode
  onModeChange: (m: Mode) => void
}

function VerticalPicker<T extends string>({
  label,
  options,
  selected,
  onChange
}: {
  label: string
  options: T[]
  selected: T
  onChange: (val: T) => void
}) {
  const currentIndex = options.indexOf(selected)
  const middleOffset = 50 * options.length
  const [vIdx, setVIdx] = React.useState(middleOffset + currentIndex)

  React.useEffect(() => {
    const mod = ((vIdx % options.length) + options.length) % options.length
    if (mod !== currentIndex) setVIdx(middleOffset + currentIndex)
  }, [currentIndex, options.length, middleOffset, vIdx])

  const handleUp = () => {
    setVIdx((v) => v - 1)
    onChange(options[currentIndex === 0 ? options.length - 1 : currentIndex - 1])
  }
  const handleDown = () => {
    setVIdx((v) => v + 1)
    onChange(options[currentIndex === options.length - 1 ? 0 : currentIndex + 1])
  }

  const repeated = React.useMemo(() => Array(100).fill(options).flat(), [options])

  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-col items-center justify-center min-w-0 lg:w-44"
    >
      <button
        onClick={handleUp}
        aria-label={`Previous ${label}`}
        className="text-muted p-1 max-lg:min-h-11 max-lg:min-w-11 transition-colors hover:text-btn-background"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
      <span role="status" className="sr-only">
        {label}: {selected}
      </span>
      <div aria-hidden="true" className="relative h-10 w-full overflow-hidden my-1">
        <div
          className="absolute w-full flex flex-col transition-transform duration-300 ease-in-out"
          style={{ transform: `translateY(-${vIdx * 40}px)` }}
        >
          {repeated.map((opt, i) => (
            <div
              key={i}
              className="h-10 flex items-center justify-center text-[hsl(50,100%,52%)] text-3xl font-medium w-full text-center truncate select-none"
            >
              {opt}
            </div>
          ))}
        </div>
      </div>
      <button
        onClick={handleDown}
        aria-label={`Next ${label}`}
        className="text-muted p-1 max-lg:min-h-11 max-lg:min-w-11 transition-colors hover:text-btn-background"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </div>
  )
}

export default function ControlBar({
  selectedType,
  onTypeChange,
  selectedDifficulty,
  onDifficultyChange,
  selectedLength,
  onLengthChange,
  selectedMode,
  onModeChange
}: ControlBarProps) {
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const settingsRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    function handle(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node))
        setSettingsOpen(false)
    }
    document.addEventListener("mousedown", handle)
    return () => document.removeEventListener("mousedown", handle)
  }, [])

  const lengthOptions = selectedMode === "timed" ? SECONDS_OPTIONS : QUESTIONS_OPTIONS

  // If current selectedLength isn't in the new set, auto-pick the first option
  React.useEffect(() => {
    if (!lengthOptions.includes(selectedLength)) onLengthChange(lengthOptions[0])
  }, [selectedMode, lengthOptions, onLengthChange, selectedLength])

  return (
    <div className="relative grid w-full max-w-[850px] grid-cols-2 items-center gap-x-3 gap-y-2 p-4 lg:flex lg:h-[140px] lg:justify-center lg:gap-8 lg:px-10 lg:py-6 rounded-2xl text-sm font-medium text-muted bg-foreground/30 shadow-lg">
      <VerticalPicker
        label="operation"
        options={TYPES}
        selected={selectedType}
        onChange={onTypeChange}
      />

      <div className="hidden lg:block w-1 h-16 bg-foreground mx-2 rounded-full" />

      <VerticalPicker
        label="difficulty"
        options={DIFFICULTIES}
        selected={selectedDifficulty}
        onChange={onDifficultyChange}
      />

      <div className="hidden lg:block w-1 h-16 bg-foreground mx-2 rounded-full" />

      <div className="col-span-2 grid grid-cols-4 items-center gap-2 lg:flex lg:gap-4">
        {lengthOptions.map((val) => (
          <button
            key={val}
            onClick={() => onLengthChange(val)}
            aria-pressed={selectedLength === val}
            className={`min-h-11 px-1 py-1.5 text-2xl font-bold lg:min-h-0 lg:px-3 lg:text-4xl rounded-full transition-all duration-150 ${
              selectedLength === val
                ? "text-[hsl(50,100%,52%)]"
                : "text-muted hover:text-[hsl(50,100%,52%)]"
            }`}
          >
            {val}
          </button>
        ))}
      </div>

      <div
        ref={settingsRef}
        className="col-span-2 flex flex-col items-end lg:absolute lg:inset-y-0 lg:right-3 lg:pt-3"
      >
        <button
          onClick={() => setSettingsOpen((v) => !v)}
          title="Session options"
          aria-expanded={settingsOpen}
          className={`w-11 h-11 lg:w-8 lg:h-8 flex items-center justify-center rounded-lg transition-all ${
            settingsOpen
              ? "bg-[hsl(50,100%,52%)] text-black"
              : "text-muted hover:text-[hsl(50,100%,52%)]"
          }`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        {settingsOpen && (
          <div className="mt-2 w-full max-w-56 lg:absolute lg:top-full lg:right-0 lg:w-56 2xl:top-3 2xl:left-full 2xl:right-auto 2xl:ml-3 2xl:mt-0 bg-[#17150F] border border-[#2C2920] rounded-xl p-4 shadow-2xl z-50 flex flex-col gap-3">
            <p className="text-xs text-[#C8BCAD] font-semibold uppercase tracking-wider">Mode</p>
            <div className="flex gap-2">
              {(["timed", "question based"] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => onModeChange(m)}
                  aria-pressed={selectedMode === m}
                  className={`flex-1 min-h-11 lg:min-h-0 py-2 rounded-lg text-sm font-bold border transition-all capitalize ${
                    selectedMode === m
                      ? "bg-[hsl(50,100%,52%)] text-black border-transparent"
                      : "border-[#2C2920] text-[#C8BCAD] hover:border-[hsl(50,100%,52%)]"
                  }`}
                >
                  {m === "timed" ? "Timed" : "Questions"}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
