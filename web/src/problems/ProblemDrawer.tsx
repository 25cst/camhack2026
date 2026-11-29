import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { DifficultyText } from '../components/Difficulty'
import { AttemptedIcon, CheckCircleIcon, ListIcon, SearchIcon, SolvedCountIcon } from '../components/icons'
import { Drawer } from '../workspace/Drawer'
import { problems, type Problem } from '.'
import { statusOf } from './status'

interface Props {
  open: boolean
  current: Problem
  onClose(): void
}

/**
 * The problem list, sliding in over the left of a problem's workspace, like
 * LeetCode's: search, then every problem with its status and difficulty, the
 * open one highlighted. Picking one opens it; Escape or a click outside closes
 * the list. Its title links to the full list page.
 */
export function ProblemDrawer({ open, current, onClose }: Props) {
  const { search } = useLocation()
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const q = query.trim().toLowerCase()
  const shown = q ? problems.filter((p) => `${p.id}. ${p.title}`.toLowerCase().includes(q)) : problems
  // Read on every render, so a problem just solved shows as solved.
  const solved = problems.filter((p) => statusOf(p) === 'solved').length

  return (
    <Drawer
      open={open}
      icon={ListIcon}
      title="Problem List"
      titleLink={{ pathname: '/problems', search }}
      onClose={onClose}
    >
      <div className="shrink-0 p-2 pb-1">
        <label className="relative block">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-label-3" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions"
            aria-label="Search questions"
            className="h-8 w-full rounded-full bg-fill-2 pr-3 pl-[34px] text-sm text-label-1 outline-none placeholder:text-label-3 focus:bg-fill-3 max-sm:text-base"
          />
        </label>
      </div>
      <div ref={list} role="list" className="min-h-0 flex-1 overflow-y-auto p-2 pt-1">
        {shown.map((p) => {
          const status = statusOf(p)
          const active = p.slug === current.slug
          return (
            <Link
              key={p.slug}
              to={{ pathname: `/problems/${p.slug}/description`, search }}
              onClick={onClose}
              role="listitem"
              aria-current={active ? 'page' : undefined}
              className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm ${active ? 'bg-fill-3' : 'hover:bg-fill-2'}`}
            >
              <span className="flex w-4 shrink-0 justify-center" title={status ?? undefined}>
                {status === 'solved' && <CheckCircleIcon className="size-4 text-green-s" />}
                {status === 'attempted' && <AttemptedIcon className="size-4 text-medium" />}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-label-1">
                {p.id}. {p.title}
              </span>
              <span className="shrink-0 text-xs">
                <DifficultyText difficulty={p.difficulty} />
              </span>
            </Link>
          )
        })}
        {shown.length === 0 && <div className="py-10 text-center text-sm text-label-3">No problems match.</div>}
      </div>
      <p className="flex shrink-0 items-center gap-1.5 border-t border-border px-4 py-3 text-xs text-label-3">
        <SolvedCountIcon className="size-3.5" />
        {solved}/{problems.length} Solved
      </p>
    </Drawer>
  )
}
