import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DifficultyText } from '../components/Difficulty'
import { AttemptedIcon, CheckCircleIcon, SearchIcon, SolvedCountIcon } from '../components/icons'
import { SiteNav } from '../components/SiteNav'
import { keys, load } from '../lib/storage'
import { problems, type Difficulty, type Problem } from '../problems'
import { hasSavedFiles } from '../workspace/savedFiles'

type Status = 'solved' | 'attempted' | null

function statusOf(p: Problem): Status {
  if (load(keys.solved(p.slug), false)) return 'solved'
  if (hasSavedFiles(p.slug)) return 'attempted'
  return null
}

const difficulties: (Difficulty | 'All')[] = ['All', 'Easy', 'Medium', 'Hard']

export function ProblemListPage() {
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty | 'All'>('All')
  const [topic, setTopic] = useState<string | null>(null)

  const statuses = useMemo(() => new Map(problems.map((p) => [p.slug, statusOf(p)])), [])
  const solved = [...statuses.values()].filter((s) => s === 'solved').length

  const topics = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of problems) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [])

  const filtered = problems.filter((p) => {
    const q = query.trim().toLowerCase()
    if (q && !`${p.id}. ${p.title}`.toLowerCase().includes(q)) return false
    if (difficulty !== 'All' && p.difficulty !== difficulty) return false
    if (topic && !p.tags.includes(topic)) return false
    return true
  })

  return (
    <div className="min-h-full bg-layer-1">
      <SiteNav />
      <main className="mx-auto max-w-[920px] px-4 pt-6 pb-16 sm:px-6">
        {/* Topic pills */}
        <TopicStrip>
          <TopicPill active={topic === null} onClick={() => setTopic(null)}>
            All Topics
          </TopicPill>
          {topics.map(([name, count]) => (
            <TopicPill key={name} active={topic === name} onClick={() => setTopic(topic === name ? null : name)}>
              {name}
              <span className="ml-1.5 rounded-full bg-fill-3 px-1.5 text-xs leading-5 text-label-2">{count}</span>
            </TopicPill>
          ))}
        </TopicStrip>

        <div className="mt-4 mb-4 h-px bg-divider" />

        {/* Search, difficulty filter, solved count */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative block min-w-0 flex-1 sm:max-w-[240px]">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-3" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions"
              className="h-8 w-full rounded-full bg-fill-2 pr-3 pl-[34px] text-sm text-label-1 outline-none placeholder:text-label-3 focus:bg-fill-3 max-sm:text-base"
            />
          </label>
          <div className="flex h-8 items-center rounded-full bg-fill-2 p-0.5" role="group" aria-label="Difficulty">
            {difficulties.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={difficulty === d}
                onClick={() => setDifficulty(d)}
                className={`h-7 rounded-full px-3 text-sm ${
                  difficulty === d ? 'bg-fill-4' : 'hover:bg-fill-3'
                }`}
              >
                {d === 'All' ? <span className="text-label-1">All</span> : <DifficultyText difficulty={d} />}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1.5 text-sm text-label-2">
            <SolvedCountIcon className="size-4" />
            {solved}/{problems.length} Solved
          </div>
        </div>

        {/* Problems */}
        <div role="list">
          {filtered.map((p, i) => {
            const status = statuses.get(p.slug)
            return (
              <Link
                key={p.slug}
                to={`/problems/${p.slug}/description`}
                role="listitem"
                className={`flex h-11 items-center gap-3 rounded-lg px-4 ${
                  i % 2 === 0 ? 'bg-fill-1' : ''
                }`}
              >
                <span className="flex w-4 shrink-0 justify-center" title={status ?? undefined}>
                  {status === 'solved' && <CheckCircleIcon className="size-4 text-green-s" />}
                  {status === 'attempted' && <AttemptedIcon className="size-4 text-medium" />}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium text-label-1">
                  {p.id}. {p.title}
                </span>
                <span className="hidden w-[220px] shrink-0 truncate text-right text-[13px] text-label-3 md:block">
                  {p.tags.join(' · ')}
                </span>
                <span className="w-[52px] shrink-0 text-sm">
                  <DifficultyText difficulty={p.difficulty} />
                </span>
              </Link>
            )
          })}
          {filtered.length === 0 && (
            <div className="py-16 text-center text-sm text-label-3">No problems match your filters.</div>
          )}
        </div>
      </main>
    </div>
  )
}

/**
 * Single row of pills that scrolls sideways. Edges fade out where there is
 * more to scroll, with « / » buttons to page through.
 */
function TopicStrip({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  const update = useCallback(() => {
    const el = strip.current
    if (!el) return
    const left = el.scrollLeft > 1
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }))
  }, [])

  useEffect(() => {
    const el = strip.current
    if (!el) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [update])

  const page = (direction: 1 | -1) => {
    const el = strip.current
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.7 })
  }

  const mask = `linear-gradient(to right, ${edges.left ? 'transparent, black 64px' : 'black'}, ${
    edges.right ? 'black calc(100% - 64px), transparent' : 'black'
  })`

  return (
    <div className="relative">
      <div
        ref={strip}
        onScroll={update}
        className="flex gap-3 overflow-x-auto scrollbar-none"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        {children}
      </div>
      {edges.left && (
        <ScrollButton direction="left" onClick={() => page(-1)}>
          «
        </ScrollButton>
      )}
      {edges.right && (
        <ScrollButton direction="right" onClick={() => page(1)}>
          »
        </ScrollButton>
      )}
    </div>
  )
}

function ScrollButton({
  direction,
  onClick,
  children,
}: {
  direction: 'left' | 'right'
  onClick(): void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction === 'left' ? 'Scroll topics left' : 'Scroll topics right'}
      className={`absolute top-0 flex h-10 w-8 items-center justify-center text-xl text-label-2 hover:text-label-1 ${
        direction === 'left' ? 'left-0' : 'right-0'
      }`}
    >
      {children}
    </button>
  )
}

function TopicPill({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick(): void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-10 shrink-0 items-center rounded-full px-4 text-[15px] whitespace-nowrap ${
        active ? 'bg-white text-black' : 'bg-fill-3 text-label-1 hover:bg-fill-4'
      }`}
    >
      {children}
    </button>
  )
}
