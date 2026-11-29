import { useEffect, useMemo, useState } from 'react'
import { keys, load, remove, save } from '../lib/storage'
import type { Problem } from '../problems'
import type { CaseInputs } from './caseRun'

export interface TestCases {
  cases: CaseInputs[]
  /** Index of the case every console tab shows. Always valid. */
  selected: number
  /** The player has added, removed or edited cases. */
  modified: boolean
  /** Added by the player (so removable), not one of the problem's own. */
  isCustom(i: number): boolean
  select(i: number): void
  /** Set one input of the selected case. */
  setInput(param: string, value: string): void
  /** Adds a copy of the selected case and selects it. */
  add(): void
  /** Only custom cases can be removed. */
  remove(i: number): void
  reset(): void
  /** The problem's expected lines for these inputs; null for custom cases. */
  expectedFor(inputs: CaseInputs): string[] | null
}

/**
 * The editable test cases of the console panel, saved per problem. The
 * problem's own cases always come first and can't be removed; the player's
 * come after them.
 */
export function useTestCases({ slug, tests }: Problem): TestCases {
  // Always at least one case, so there's something to select and run.
  const defaults = useMemo(() => (tests.cases.length ? tests.cases.map((c) => ({ ...c.inputs })) : [{}]), [tests])
  const [cases, setCases] = useState<CaseInputs[]>(() => {
    const stored = load<unknown>(keys.cases(slug), null)
    // Anything missing the problem's cases is from an older format: start over.
    if (!Array.isArray(stored) || stored.length < defaults.length) return defaults
    // Inputs used to be `messages`, for the first file; now they're named after it.
    return (stored as CaseInputs[]).map(({ messages, ...c }) =>
      messages !== undefined && tests.params[0] && !(tests.params[0] in c) ? { [tests.params[0]]: messages, ...c } : c,
    )
  })
  const [chosen, setChosen] = useState(0)
  const selected = Math.max(0, Math.min(chosen, cases.length - 1))
  const modified = JSON.stringify(cases) !== JSON.stringify(defaults)

  useEffect(() => {
    if (modified) save(keys.cases(slug), cases)
    else remove(keys.cases(slug))
  }, [cases, modified, slug])

  const isCustom = (i: number) => i >= defaults.length

  return {
    cases,
    selected,
    modified,
    isCustom,
    select: setChosen,
    setInput(param, value) {
      setCases((cs) => cs.map((c, i) => (i === selected ? { ...c, [param]: value } : c)))
    },
    add() {
      setCases((cs) => [...cs, { ...cs[selected] }])
      setChosen(cases.length)
    },
    remove(i) {
      if (!isCustom(i)) return
      setCases((cs) => cs.filter((_, j) => j !== i))
      setChosen((c) => (c >= i ? Math.max(0, c - 1) : c))
    },
    reset() {
      setCases(defaults)
      setChosen(0)
    },
    expectedFor(inputs) {
      const match = tests.cases.find((c) =>
        tests.params.every((p) => (c.inputs[p] ?? '').trim() === (inputs[p] ?? '').trim()),
      )
      return match?.expected ?? null
    },
  }
}
