import type { Difficulty } from '../problems'

const text: Record<Difficulty, string> = {
  Easy: 'text-easy',
  Medium: 'text-medium',
  Hard: 'text-hard',
}

/** "Easy" / "Med." / "Hard" as shown in the problem list. */
export function DifficultyText({ difficulty }: { difficulty: Difficulty }) {
  return <span className={text[difficulty]}>{difficulty === 'Medium' ? 'Med.' : difficulty}</span>
}

/** The pill under the problem title. */
export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const color = difficulty === 'Easy' ? 'text-easy-badge' : text[difficulty]
  return (
    <span className={`inline-flex h-6 items-center rounded-full bg-fill-3 px-2 text-xs ${color}`}>{difficulty}</span>
  )
}
