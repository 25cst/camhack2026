import { useRef } from 'react'
import { DifficultyBadge } from '../components/Difficulty'
import { TagIcon } from '../components/icons'
import { Markdown } from '../components/Markdown'
import type { Problem } from '../problems'

export function DescriptionView({ problem }: { problem: Problem }) {
  const topics = useRef<HTMLElement>(null)

  return (
    <div className="h-full overflow-y-auto px-4 pt-4 pb-10">
      <h1 className="mb-3 text-2xl leading-8 font-semibold text-label-1">
        {problem.id}. {problem.title}
      </h1>
      <div className="mb-4 flex flex-wrap gap-1.5">
        <DifficultyBadge difficulty={problem.difficulty} />
        {problem.tags.length > 0 && (
          <button
            type="button"
            onClick={() => topics.current?.scrollIntoView()}
            className="inline-flex h-6 items-center gap-1 rounded-full bg-fill-3 px-2 text-xs text-label-1 hover:bg-fill-4"
          >
            <TagIcon className="size-3.5" />
            Topics
          </button>
        )}
      </div>

      <Markdown>{problem.description}</Markdown>

      {problem.tags.length > 0 && (
        <section ref={topics} className="mt-8 border-t border-divider pt-4">
          <div className="flex items-center gap-2 text-label-1">
            <TagIcon className="size-4 text-label-2" />
            Topics
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {problem.tags.map((tag) => (
              <span key={tag} className="inline-flex h-6 items-center rounded-full bg-fill-3 px-2 text-xs text-label-1">
                {tag}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function EditorialView({ problem }: { problem: Problem }) {
  if (!problem.editorial) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-label-3">
        No editorial for this problem yet.
      </div>
    )
  }
  return (
    <div className="h-full overflow-y-auto px-4 pt-4 pb-10">
      <Markdown>{problem.editorial}</Markdown>
    </div>
  )
}
