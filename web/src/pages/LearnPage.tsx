import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Markdown } from '../components/Markdown'
import { SiteNav } from '../components/SiteNav'
import article from '../../learn.md?raw'

/** The home page: the article in /learn.md. */
export function LearnPage() {
  const { hash } = useLocation()

  // The article renders after the browser's own jump-to-#heading, so redo it.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView()
  }, [hash])

  return (
    <div className="min-h-full bg-layer-1">
      <SiteNav />
      <main className="mx-auto max-w-[760px] px-4 pt-8 pb-24 sm:px-6">
        <article>
          <Markdown linkHeadings>{article}</Markdown>
        </article>
      </main>
    </div>
  )
}
