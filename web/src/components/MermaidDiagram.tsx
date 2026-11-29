import { useEffect, useId, useState } from 'react'
import { errorMessage } from '../lib/errorMessage'

// ```mermaid blocks in problem statements and editorials. Mermaid is big, so
// it's loaded the first time a page has a diagram.

let loaded: Promise<typeof import('mermaid').default> | null = null

function loadMermaid() {
  loaded ??= import('mermaid').then(({ default: mermaid }) => {
    // Colours from the design tokens in index.css.
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'strict',
      // The site's --font-sans: mermaid sizes boxes by measuring text in this font.
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
      themeVariables: {
        darkMode: true,
        background: '#262626',
        primaryColor: '#303030',
        primaryBorderColor: '#5c5c5c',
        primaryTextColor: '#f5f5f5',
        lineColor: '#a8a8a8',
        textColor: '#f5f5f5',
        noteBkgColor: '#3a3326',
        noteTextColor: '#f5f5f5',
        noteBorderColor: '#ffa116',
        actorBkg: '#303030',
        actorBorder: '#5c5c5c',
        signalColor: '#a8a8a8',
        signalTextColor: '#f5f5f5',
        edgeLabelBackground: '#262626',
        clusterBkg: '#262626',
      },
    })
    return mermaid
  })
  return loaded
}

export function MermaidDiagram({ source }: { source: string }) {
  // Mermaid needs an id that's a valid CSS selector.
  const id = `mermaid-${useId().replace(/[^\w-]/g, '')}`
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadMermaid()
      .then((mermaid) => mermaid.render(id, source))
      .then(({ svg }) => {
        if (!cancelled) setSvg(svg)
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(errorMessage(e))
      })
    return () => {
      cancelled = true
    }
  }, [id, source])

  if (error !== null) {
    return (
      <pre>
        <code>{source}</code>
        {'\n'}
        <span className="text-red-s">Diagram error: {error}</span>
      </pre>
    )
  }
  // The SVG is mermaid's output with securityLevel strict, from our own files.
  if (svg !== null) return <div className="mermaid-diagram" dangerouslySetInnerHTML={{ __html: svg }} />
  return <div className="mermaid-diagram mermaid-loading">Loading diagram…</div>
}
