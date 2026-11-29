import { useState, type ReactNode } from 'react'
import { CloseIcon, PlusIcon, ResetIcon, Spinner } from '../components/icons'
import type { CaseStatus, RunCase } from '../runner/protocol'
import type { NetworkEntry, RunState, Verdict } from '../runner/useRunner'

export type CaseInputs = Record<string, string>

// ---------------------------------------------------------------- shared bits

const dotColor: Record<CaseStatus, string> = {
  passed: 'bg-green-s',
  failed: 'bg-red-s',
  error: 'bg-red-s',
  finished: 'bg-label-3',
}

function CasePill({
  label,
  active,
  status,
  running,
  onClick,
  onRemove,
}: {
  label: string
  active: boolean
  status?: CaseStatus | null
  running?: boolean
  onClick(): void
  onRemove?(): void
}) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        onClick={onClick}
        className={`flex h-[29px] items-center gap-1.5 rounded-lg px-4 text-sm font-medium ${
          active ? 'bg-fill-3 text-label-1' : 'text-label-4 hover:bg-fill-3'
        }`}
      >
        {running ? (
          <Spinner className="size-3 text-label-3" />
        ) : (
          status && <span className={`size-1.5 rounded-full ${dotColor[status]}`} />
        )}
        {label}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          className="absolute -top-1 -right-1 hidden size-4 items-center justify-center rounded-full bg-layer-pop text-label-2 shadow group-hover:flex hover:text-label-1 max-md:flex"
        >
          <CloseIcon className="size-2.5" strokeWidth={3} />
        </button>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="mb-2 text-xs font-medium text-[rgb(239_242_246/0.6)]">{label}</div>
      {children}
    </div>
  )
}

function ValueBox({ children, tone = 'normal' }: { children: ReactNode; tone?: 'normal' | 'error' }) {
  return (
    <div
      className={`rounded-lg px-3 py-2.5 font-mono text-sm whitespace-pre-wrap break-all ${
        tone === 'error' ? 'bg-red-bg text-red-s' : 'bg-fill-3 text-label-1'
      }`}
    >
      {children}
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="flex h-full min-h-24 items-center justify-center p-6 text-center text-sm text-label-3">{children}</div>
}

// ------------------------------------------------------------------ Testcase

export function TestcaseView({
  params,
  cases,
  active,
  modified,
  onSelect,
  onChange,
  onAdd,
  onRemove,
  onReset,
}: {
  params: string[]
  cases: CaseInputs[]
  active: number
  modified: boolean
  onSelect(i: number): void
  onChange(i: number, param: string, value: string): void
  onAdd(): void
  onRemove(i: number): void
  onReset(): void
}) {
  const current = cases[active]
  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-2">
        {cases.map((_, i) => (
          <CasePill
            key={i}
            label={`Case ${i + 1}`}
            active={i === active}
            onClick={() => onSelect(i)}
            onRemove={cases.length > 1 ? () => onRemove(i) : undefined}
          />
        ))}
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add test case"
          className="flex size-[29px] items-center justify-center rounded-lg text-label-2 hover:bg-fill-3 hover:text-label-1"
        >
          <PlusIcon className="size-4" />
        </button>
        {modified && (
          <button
            type="button"
            onClick={onReset}
            title="Reset test cases"
            className="ml-auto flex h-[29px] items-center gap-1.5 rounded-lg px-2 text-xs text-label-2 hover:bg-fill-3 hover:text-label-1"
          >
            <ResetIcon className="size-3.5" />
            Reset
          </button>
        )}
      </div>
      {params.length === 0 && <Empty>This problem has no inputs.</Empty>}
      {current &&
        params.map((param) => (
          <Field key={param} label={`${param} =`}>
            <textarea
              value={current[param] ?? ''}
              onChange={(e) => onChange(active, param, e.target.value)}
              rows={Math.max(1, (current[param] ?? '').split('\n').length)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="block w-full resize-none rounded-lg border border-transparent bg-fill-3 px-3 py-2.5 font-mono text-sm text-label-1 outline-none [field-sizing:content] focus:border-blue-s max-md:text-base"
            />
          </Field>
        ))}
    </div>
  )
}

// --------------------------------------------------------------- Test Result

const verdictColor: Partial<Record<Verdict, string>> = {
  Accepted: 'text-green-s',
  'Wrong Answer': 'text-red-s',
  'Runtime Error': 'text-red-s',
  'Compile Error': 'text-red-s',
  'Time Limit Exceeded': 'text-red-s',
  'Internal Error': 'text-red-s',
  Cancelled: 'text-label-2',
}

/** Verdicts where no test case got to run. */
const runLevel = new Set<Verdict>(['Compile Error', 'Runtime Unavailable', 'Internal Error'])

export function ResultView({ run, params }: { run: RunState; params: string[] }) {
  const [selected, setSelected] = useState(0)

  if (run.status === 'idle') return <Empty>You must run your code first.</Empty>

  const verdict = run.verdict
  const totalMs = run.results.reduce((sum, r) => sum + (r?.runtimeMs ?? 0), 0)
  const index = Math.min(selected, run.cases.length - 1)
  const testCase: RunCase | undefined = run.cases[index]
  const result = run.results[index]
  const showCases = !(verdict && runLevel.has(verdict)) && run.cases.length > 0

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <div className="mb-4 flex items-baseline gap-2">
        {verdict ? (
          <h2 className={`text-xl font-medium ${verdictColor[verdict] ?? 'text-label-1'}`}>{verdict}</h2>
        ) : (
          <h2 className="flex items-center gap-2 text-xl font-medium text-label-2">
            <Spinner className="size-4" /> Running…
          </h2>
        )}
        {verdict && showCases && <span className="text-xs text-label-3">Runtime: {Math.round(totalMs)} ms</span>}
      </div>

      {run.message && (
        <div className="mb-4">
          <ValueBox tone={verdict === 'Runtime Unavailable' ? 'normal' : 'error'}>{run.message}</ValueBox>
        </div>
      )}

      {showCases && testCase && (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {run.cases.map((_, i) => (
              <CasePill
                key={i}
                label={`Case ${i + 1}`}
                active={i === index}
                status={run.results[i]?.status}
                running={run.runningCase === i}
                onClick={() => setSelected(i)}
              />
            ))}
          </div>

          <Field label="Input">
            <div className="space-y-2">
              {params.map((p) => (
                <div key={p} className="rounded-lg bg-fill-3 px-3 py-2.5">
                  <div className="mb-1 text-xs text-label-3">{p} =</div>
                  <div className="font-mono text-sm break-all whitespace-pre-wrap text-label-1">{testCase.inputs[p]}</div>
                </div>
              ))}
            </div>
          </Field>

          {result?.error ? (
            <Field label="Error">
              <ValueBox tone="error">{result.error}</ValueBox>
            </Field>
          ) : (
            <Field label="Output">
              <ValueBox>
                {result ? (result.output ?? '') : <span className="text-label-3">{run.status === 'running' ? 'Running…' : 'Not run'}</span>}
              </ValueBox>
            </Field>
          )}

          <Field label="Expected">
            <ValueBox>
              {testCase.expected ?? <span className="text-label-3">No expected output for a custom test case.</span>}
            </ValueBox>
          </Field>
        </>
      )}
    </div>
  )
}

// ------------------------------------------------------------------- Network

function StatusBadge({ entry }: { entry: NetworkEntry }) {
  if (entry.status === undefined) return <Spinner className="size-3.5 text-label-3" />
  if (entry.status === null) return <span className="text-red-s">failed</span>
  const color = entry.status < 300 ? 'text-green-s' : entry.status < 400 ? 'text-blue-s' : 'text-red-s'
  return <span className={color}>{entry.status}</span>
}

export function NetworkView({ run }: { run: RunState }) {
  const [filter, setFilter] = useState<number | null>(null)
  const [open, setOpen] = useState<number | null>(null)

  if (run.status === 'idle') return <Empty>Requests your program makes with SEND will appear here.</Empty>
  if (run.requests.length === 0) {
    return <Empty>{run.status === 'running' ? 'No requests yet…' : 'Your program made no requests.'}</Empty>
  }

  const casesWithRequests = [...new Set(run.requests.map((r) => r.case))].sort((a, b) => a - b)
  const visible = run.requests.filter((r) => filter === null || r.case === filter)

  return (
    <div className="h-full overflow-y-auto px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <CasePill label="All" active={filter === null} onClick={() => setFilter(null)} />
        {casesWithRequests.map((c) => (
          <CasePill key={c} label={`Case ${c + 1}`} active={filter === c} onClick={() => setFilter(c)} />
        ))}
        <span className="ml-auto text-xs text-label-3">
          {visible.length} request{visible.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="font-mono text-[13px]">
        {visible.map((entry, i) => {
          const expanded = open === entry.id
          return (
            <div key={entry.id} className={`rounded-lg ${i % 2 === 0 ? 'bg-fill-1' : ''}`}>
              <button
                type="button"
                onClick={() => setOpen(expanded ? null : entry.id)}
                aria-expanded={expanded}
                className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-fill-3"
              >
                <span className="flex w-11 shrink-0 items-center">
                  <StatusBadge entry={entry} />
                </span>
                <span className="w-8 shrink-0 text-label-3">{entry.method}</span>
                <span className="min-w-0 flex-1 truncate text-label-1" title={entry.url}>
                  {entry.url}
                </span>
                {filter === null && <span className="shrink-0 text-label-3 max-sm:hidden">case {entry.case + 1}</span>}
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
        })}
      </div>
    </div>
  )
}
