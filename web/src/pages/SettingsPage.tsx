import { useState, type ReactNode } from 'react'
import { SiteNav } from '../components/SiteNav'
import {
  defaultNetworkSettings,
  loadNetworkSettings,
  saveNetworkSettings,
  type NetworkSettings,
} from '../runner/network'
import {
  clampParallelCases,
  defaultRunSettings,
  loadRunSettings,
  MAX_PARALLEL_CASES,
  saveRunSettings,
  type RunSettings,
} from '../runner/runSettings'

const modes: { id: NetworkSettings['mode']; label: string; description: ReactNode }[] = [
  {
    id: 'fake',
    label: 'Fake network',
    description: (
      <>
        Every request is answered in the browser. <code>https://123.echo-server.siri.ws/5</code> replies{' '}
        <code>5</code> after 123 ms, like the real echo server; any other URL replies with its <code>n</code> query
        parameter, or <code>0</code>. Nothing leaves your machine.
      </>
    ),
  },
  {
    id: 'real',
    label: 'Real network',
    description: (
      <>
        <code>http://</code> and <code>https://</code> requests go out with <code>fetch</code>, so the server
        must allow CORS. <code>node://</code> messages between your nodes never leave the browser.
      </>
    ),
  },
]

export function SettingsPage() {
  const [settings, setSettings] = useState(loadNetworkSettings)
  const apply = (next: NetworkSettings) => {
    setSettings(next)
    saveNetworkSettings(next)
  }
  const update = (patch: Partial<NetworkSettings>) => apply({ ...settings, ...patch })

  const [run, setRun] = useState(loadRunSettings)
  const applyRun = (next: RunSettings) => {
    setRun(next)
    saveRunSettings(next)
  }
  const updateRun = (patch: Partial<RunSettings>) => applyRun({ ...run, ...patch })

  return (
    <div className="min-h-full bg-layer-1">
      <SiteNav />
      <main className="mx-auto max-w-[680px] px-4 pt-8 pb-16 sm:px-6">
        <h1 className="mb-6 text-2xl font-medium">Settings</h1>

        <section className="rounded-lg bg-layer-2 p-4 sm:p-5">
          <h2 className="text-base font-medium">Network</h2>
          <p className="mt-1 mb-4 text-sm text-label-2">
            Where your program's <code>send</code> requests go. Applies to the next run.
          </p>

          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Network mode">
            {modes.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
                  settings.mode === m.id ? 'border-blue-s bg-blue-bg' : 'border-border hover:bg-fill-1'
                }`}
              >
                <input
                  type="radio"
                  name="network-mode"
                  value={m.id}
                  checked={settings.mode === m.id}
                  onChange={() => update({ mode: m.id })}
                  className="mt-1 accent-blue-s"
                />
                <span>
                  <span className="block text-sm font-medium text-label-1">{m.label}</span>
                  <span className="block text-sm text-label-2">{m.description}</span>
                </span>
              </label>
            ))}
          </div>

          <label className="mt-5 block">
            <span className="block text-sm font-medium text-label-1">Fake network latency</span>
            <span className="block text-sm text-label-2">
              Each fake reply waits a random time up to this long, so replies can arrive out of order.
            </span>
            <span className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={10000}
                step={10}
                value={settings.fakeMaxLatencyMs}
                onChange={(e) => update({ fakeMaxLatencyMs: Math.max(0, Number(e.target.value) || 0) })}
                className="h-8 w-28 rounded-[5px] bg-fill-3 px-3 text-sm text-label-1 outline-none focus:bg-fill-4 max-sm:text-base"
              />
              <span className="text-sm text-label-2">ms max</span>
            </span>
          </label>

          <button
            type="button"
            onClick={() => apply(defaultNetworkSettings)}
            className="mt-5 h-8 rounded-[5px] bg-fill-2 px-3 text-sm text-label-2 hover:bg-fill-3 hover:text-label-1"
          >
            Reset to defaults
          </button>
        </section>

        <section className="mt-4 rounded-lg bg-layer-2 p-4 sm:p-5">
          <h2 className="text-base font-medium">Running</h2>
          <p className="mt-1 mb-4 text-sm text-label-2">How test cases are run. Applies to the next run.</p>

          <label className="block">
            <span className="block text-sm font-medium text-label-1">Parallel test cases</span>
            <span className="block text-sm text-label-2">
              How many test cases run at the same time, each in its own worker. Use 1 to run them one after
              another, which keeps breakpoints from pausing several cases at once.
            </span>
            <span className="mt-2 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={MAX_PARALLEL_CASES}
                step={1}
                value={run.parallelCases}
                onChange={(e) => updateRun({ parallelCases: clampParallelCases(Number(e.target.value)) })}
                className="h-8 w-28 rounded-[5px] bg-fill-3 px-3 text-sm text-label-1 outline-none focus:bg-fill-4 max-sm:text-base"
              />
              <span className="text-sm text-label-2">at once</span>
            </span>
          </label>

          <button
            type="button"
            onClick={() => applyRun(defaultRunSettings)}
            className="mt-5 h-8 rounded-[5px] bg-fill-2 px-3 text-sm text-label-2 hover:bg-fill-3 hover:text-label-1"
          >
            Reset to defaults
          </button>
        </section>
      </main>
    </div>
  )
}
