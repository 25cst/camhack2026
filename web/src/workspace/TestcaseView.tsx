import { useState } from 'react'
import type { CaseInputs, CaseRun } from './caseRun'
import { timedOut } from '../runner/runState'
import { Field, fieldInputClass, OutputLog, RunHeading, ValueBox, type Heading } from './ui'

function caseHeading(r: CaseRun): Heading | null {
  if (r.paused) return { text: `Paused at ${r.paused.file}, line ${r.paused.line}`, color: 'text-medium' }
  if (r.running) return { text: 'Running…', color: 'text-label-2' }
  if (r.queued) return { text: 'Waiting…', color: 'text-label-3' }
  const result = r.result
  if (!result) return null
  switch (result.status) {
    case 'passed':
      return { text: 'Passed', color: 'text-green-s' }
    case 'failed':
      return { text: 'Wrong Answer', color: 'text-red-s' }
    case 'error':
      return { text: timedOut(result) ? 'Time Limit Exceeded' : 'Runtime Error', color: 'text-red-s' }
    case 'finished':
      return { text: 'Finished', color: 'text-label-1' }
  }
}

/** The selected case's inputs (editable), then its output and expected output. */
export function TestcaseView({
  params,
  inputs,
  expected,
  hasCheck,
  run,
  onChange,
}: {
  params: string[]
  inputs: CaseInputs
  /** Lines from the problem's tests; null for custom cases. */
  expected: string[] | null
  /** The problem has a check, which passes other outputs too. */
  hasCheck: boolean
  run: CaseRun | null
  onChange(param: string, value: string): void
}) {
  const heading = run && caseHeading(run)
  const result = run?.result
  const [showDebug, setShowDebug] = useState(true)

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      {heading && <RunHeading heading={heading} spinner={run.running && !run.paused} runtimeMs={result?.runtimeMs} />}

      {params.length === 0 && <div className="mb-4 text-sm text-label-3">This problem has no inputs.</div>}
      {params.map((param) => (
        <Field key={param} label={`${param} =`}>
          <textarea
            value={inputs[param] ?? ''}
            onChange={(e) => onChange(param, e.target.value)}
            rows={Math.max(1, (inputs[param] ?? '').split('\n').length)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            className={`${fieldInputClass} resize-none [field-sizing:content]`}
          />
        </Field>
      ))}

      {run && !run.queued && (
        <OutputLog log={run.log} showDebug={showDebug} onShowDebug={setShowDebug} empty="(empty)" />
      )}

      {result?.error && (
        <Field label="Error">
          <ValueBox tone="error">{result.error}</ValueBox>
        </Field>
      )}

      <Field label={hasCheck && expected !== null ? "Expected (or anything the problem's check accepts)" : 'Expected'}>
        <ValueBox>
          {expected === null ? (
            <span className="text-label-3">No expected output for a custom test case.</span>
          ) : (
            expected.join('\n') || <span className="text-label-3">(empty)</span>
          )}
        </ValueBox>
      </Field>
    </div>
  )
}
