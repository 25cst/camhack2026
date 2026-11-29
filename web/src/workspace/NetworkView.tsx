import { memo, useCallback, useState } from 'react'
import { IncomingIcon, OutgoingIcon, Spinner } from '../components/icons'
import { plural } from '../lib/plural'
import type { NetworkEntry, OutgoingEntry } from '../runner/runState'
import type { CaseRun } from './caseRun'
import { Empty, ValueBox } from './ui'

function StatusBadge({ entry }: { entry: OutgoingEntry }) {
  if (entry.status === undefined) return <Spinner className="size-3.5 text-label-3" />
  if (entry.status === null) return <span className="text-red-s">failed</span>
  const color = entry.status < 300 ? 'text-green-s' : entry.status < 400 ? 'text-blue-s' : 'text-red-s'
  return <span className={color}>{entry.status}</span>
}

const rowClass = 'flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left'

function DirectionIcon({ direction }: { direction: NetworkEntry['direction'] }) {
  return direction === 'in' ? (
    <IncomingIcon className="size-4 shrink-0 text-easy" aria-label="Incoming" aria-hidden={false} role="img" />
  ) : (
    <OutgoingIcon className="size-4 shrink-0 text-blue-s" aria-label="Outgoing" aria-hidden={false} role="img" />
  )
}

/** Messages the test case delivered (in), and requests the program made with SEND (out). */
export function NetworkView({
  requests,
  dropped = 0,
  run,
  placeholder = "The test case's messages, and requests your program makes with SEND, will appear here when you run this case.",
}: {
  requests: NetworkEntry[]
  /** Earlier entries no longer in `requests`. */
  dropped?: number
  run: CaseRun | null
  /** Shown before it has run. */
  placeholder?: string
}) {
  const [open, setOpen] = useState<number | null>(null)
  const toggle = useCallback((id: number) => setOpen((o) => (o === id ? null : id)), [])

  if (!run) return <Empty>{placeholder}</Empty>
  if (requests.length === 0) {
    return <Empty>{run.running || !run.result ? 'Nothing yet…' : 'This case had no messages or requests.'}</Empty>
  }

  const incoming = requests.filter((r) => r.direction === 'in').length
  const outgoing = requests.length - incoming
  const summary = [
    incoming > 0 && `${plural(incoming, 'message')} in`,
    outgoing > 0 && `${plural(outgoing, 'request')} out`,
    dropped > 0 && `${dropped} earlier not shown`,
  ].filter(Boolean)

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <div className="mb-2 text-xs text-label-3">{summary.join(', ')}</div>
      <div className="font-mono text-[13px]">
        {requests.map((entry) => (
          <Row key={entry.id} entry={entry} expanded={open === entry.id} onToggle={toggle} />
        ))}
      </div>
    </div>
  )
}

/** One entry; memoised, as only the newest few change while a run goes on. */
const Row = memo(function Row({
  entry,
  expanded,
  onToggle,
}: {
  entry: NetworkEntry
  expanded: boolean
  onToggle(id: number): void
}) {
  // Striped by position with CSS, so dropping old entries doesn't re-render the rest.
  const stripe = 'odd:bg-fill-1'
  if (entry.direction === 'in') {
    return (
      <div className={`${rowClass} ${stripe}`}>
        <DirectionIcon direction="in" />
        <span className="w-11 shrink-0" />
        <span className="w-8 shrink-0 text-label-3">MSG</span>
        <span className="min-w-0 flex-1 truncate text-label-1" title={entry.value}>
          {entry.value}
        </span>
        <span className="shrink-0 truncate text-label-3">
          {entry.from ?? 'input'} → {entry.to}
        </span>
      </div>
    )
  }
  return (
    <div className={`rounded-lg ${stripe}`}>
      <button
        type="button"
        onClick={() => onToggle(entry.id)}
        aria-expanded={expanded}
        className={`${rowClass} hover:bg-fill-3`}
      >
        <DirectionIcon direction="out" />
        <span className="flex w-11 shrink-0 items-center">
          <StatusBadge entry={entry} />
        </span>
        <span className="w-8 shrink-0 text-label-3">{entry.method}</span>
        <span className="min-w-0 flex-1 truncate text-label-1" title={entry.url}>
          {entry.url}
        </span>
        <span className="w-14 shrink-0 text-right text-label-3">
          {entry.durationMs === undefined ? '' : `${Math.round(entry.durationMs)} ms`}
        </span>
      </button>
      {expanded && (
        <div className="space-y-3 px-3 pt-1 pb-3">
          <div className="text-xs break-all text-label-2">{entry.url}</div>
          {entry.error ? (
            <ValueBox tone="error">
              {entry.error}
              {/fetch/i.test(entry.error) &&
                '\n\nIf the server is up, the browser may have blocked it: the response needs an Access-Control-Allow-Origin header.'}
            </ValueBox>
          ) : entry.status === undefined ? (
            <ValueBox>
              <span className="text-label-3">Waiting for response…</span>
            </ValueBox>
          ) : (
            <ValueBox>{entry.body || <span className="text-label-3">(empty body)</span>}</ValueBox>
          )}
        </div>
      )}
    </div>
  )
})
