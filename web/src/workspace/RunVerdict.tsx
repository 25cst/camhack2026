import { Spinner } from '../components/icons'
import type { RunState, Verdict } from '../runner/runState'

const verdictColor: Partial<Record<Verdict, string>> = {
  Accepted: 'text-green-s',
  'Wrong Answer': 'text-red-s',
  'Runtime Error': 'text-red-s',
  'Compile Error': 'text-red-s',
  'Time Limit Exceeded': 'text-red-s',
  'Internal Error': 'text-red-s',
  Cancelled: 'text-label-2',
}

/** The last run's overall verdict, for the output panel's tab bar. */
export function RunVerdict({ run }: { run: RunState }) {
  if (run.paused) return <span className="px-2 text-xs font-medium text-medium">Paused</span>
  if (run.status === 'running') {
    return (
      <span className="flex items-center gap-1.5 px-2 text-xs font-medium text-label-2">
        <Spinner className="size-3" /> Running…
      </span>
    )
  }
  if (!run.verdict) return null
  return <span className={`px-2 text-xs font-medium ${verdictColor[run.verdict] ?? 'text-label-2'}`}>{run.verdict}</span>
}
