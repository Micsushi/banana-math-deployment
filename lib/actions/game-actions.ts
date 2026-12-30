"use server"

import { revalidatePath } from "next/cache"

import { getQuestionPoolSize } from "@/lib/actions/question-pool"
import { generateLocalQuestionPool } from "@/lib/questions/arithmetic-generator"
import type { Difficulty } from "@/lib/questions/arithmetic-generator"
import { createClient } from "@/lib/supabase/server"
import type { SessionConfig, Question, QuestionSubType } from "@/lib/types/database"

export async function getQuestionsForSession(
  config: SessionConfig,
  difficulty: Difficulty = "Easy"
): Promise<Question[]> {
  if (process.env.NEXT_PUBLIC_MOCK_DB === "true") {
    return getFallbackQuestions(config, difficulty)
  }

  const supabase = await createClient()

  const poolSize = getQuestionPoolSize(config)
  const sortedOperatorSet = [...config.operatorSet].sort() as QuestionSubType[]

  const { data, error } = await supabase.rpc("get_questions_for_session", {
    p_category: config.category,
    p_operator_set: sortedOperatorSet,
    p_allow_negatives: config.allowNegatives,
    p_limit: poolSize,
    p_difficulty: difficulty
  })

  if (error || !data || data.length === 0) {
    console.warn("DB RPC returned no results:", error?.message || "Empty Pool")
    return []
  }

  return data as Question[]
}

export async function createSession(
  config: SessionConfig,
  correctCount: number,
  totalCount: number,
  finalTime?: number,
  difficulty: string = "Easy",
  roundId?: string
): Promise<string> {
  const supabase = await createClient()

  const {
    data: { user }
  } = await supabase.auth.getUser()

  const accuracy = totalCount > 0 ? (correctCount / totalCount) * 100 : 0
  const sortedOperatorSet = [...config.operatorSet].sort()

  const { data, error } = await supabase
    .from("sessions")
    .insert({
      ...(roundId && { id: roundId }),
      user_id: user?.id ?? null,
      category: config.category,
      operator_set: sortedOperatorSet,
      allow_negatives: config.allowNegatives,
      session_mode: config.sessionMode,
      duration_seconds: finalTime ?? config.durationSeconds ?? null,
      question_limit: config.questionLimit ?? null,
      correct_count: correctCount,
      total_count: totalCount,
      accuracy: parseFloat(accuracy.toFixed(2)),
      cqpm:
        (finalTime ?? config.durationSeconds)
          ? parseFloat(
              (correctCount / ((finalTime ?? config.durationSeconds ?? 60) / 60)).toFixed(1)
            )
          : 0,
      is_leaderboard_eligible: isLeaderboardEligible(config),
      difficulty: difficulty
    })
    .select("id")
    .single()

  if (roundId && error?.code === "23505") {
    const existing = supabase.from("sessions").select("id").eq("id", roundId)
    const { data: existingSession, error: lookupError } = await (
      user ? existing.eq("user_id", user.id) : existing.is("user_id", null)
    ).single()
    if (!lookupError && existingSession) return existingSession.id
  }

  if (error || !data) {
    console.error("DB error creating session:", error)
    return "mock-session-id"
  }

  updateSessionPercentile(data.id).catch(console.error)
  revalidatePath("/attempts")

  return data.id
}

export async function saveSessionAnswers(
  sessionId: string,
  answers: Array<{
    id?: string
    questionId: string
    userAnswer: string
    isCorrect: boolean
    timeTakenMs: number
    orderInSession: number
  }>
): Promise<void> {
  if (sessionId === "mock-session-id") return

  const keyedAnswers = answers.filter((answer) => answer.id !== undefined).length
  if (keyedAnswers > 0 && keyedAnswers !== answers.length) {
    throw new TypeError("Answer batches must provide IDs for all answers or omit them for all")
  }

  const supabase = await createClient()

  const rows = answers.map((a) => ({
    ...(a.id !== undefined && { id: a.id }),
    session_id: sessionId,
    question_id: a.questionId,
    user_answer: a.userAnswer,
    is_correct: a.isCorrect,
    time_taken_ms: a.timeTakenMs,
    order_in_session: a.orderInSession
  }))

  const table = supabase.from("session_answers")
  const { error } = await (keyedAnswers > 0
    ? table.upsert(rows, { onConflict: "id", ignoreDuplicates: true })
    : table.insert(rows))

  if (error) {
    console.error("Error saving session answers:", error)
  }
}

async function updateSessionPercentile(sessionId: string): Promise<void> {
  const supabase = await createClient()

  const { data: percentile, error } = await supabase.rpc("calculate_session_percentile", {
    p_session_id: sessionId
  })

  if (error) {
    console.error("Error calculating percentile:", error)
    return
  }

  await supabase.from("sessions").update({ percentile }).eq("id", sessionId)
}

export async function getUserSessions(): Promise<any[]> {
  const supabase = await createClient()

  const {
    data: { user }
  } = await supabase.auth.getUser()

  if (!user) return getMockSessions()

  const { data, error } = await supabase
    .from("sessions")
    .select(
      `
      *,
      session_answers (
        *,
        question:questions (*)
      )
    `
    )
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(50)

  if (error || !data) {
    console.error("Error fetching sessions:", error)
    return getMockSessions()
  }

  return data
}

const STANDARD_PRESETS: string[][] = [
  ["addition", "division", "multiplication", "subtraction"],
  ["addition", "subtraction"],
  ["division", "multiplication"],
  ["addition"],
  ["subtraction"],
  ["multiplication"],
  ["division"]
]

function isLeaderboardEligible(config: SessionConfig): boolean {
  const sorted = [...config.operatorSet].sort().join(",")
  return STANDARD_PRESETS.some((p) => p.slice().sort().join(",") === sorted)
}

function getFallbackQuestions(config: SessionConfig, difficulty: Difficulty = "Easy"): Question[] {
  if (process.env.NEXT_PUBLIC_MOCK_DB === "true") {
    const poolSize = getQuestionPoolSize(config)
    return Array(poolSize)
      .fill(null)
      .map((_, i) => ({
        id: `mock-q-${i}`,
        category: "arithmetic",
        sub_type: "addition",
        operand_a: 1,
        operand_b: 1,
        operator: "+",
        question_text: "1 + 1 = ?",
        correct_answer: "2",
        has_negatives: false,
        difficulty: "Easy",
        created_at: new Date().toISOString()
      }))
  }

  const poolSize = getQuestionPoolSize(config)
  return generateLocalQuestionPool(config, poolSize, difficulty)
}

function getMockSessions(): any[] {
  return [
    {
      id: "mock-1",
      category: "arithmetic",
      operator_set: ["addition", "subtraction"],
      allow_negatives: false,
      session_mode: "timed",
      duration_seconds: 60,
      question_limit: null,
      correct_count: 12,
      total_count: 15,
      accuracy: 80,
      percentile: 72.5,
      completed_at: new Date().toISOString(),
      session_answers: []
    }
  ]
}
