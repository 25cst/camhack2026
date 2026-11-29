import type { ReactNode } from 'react'
import { PanelHeader, PanelShell, type TabSpec } from '../components/PanelHeader'

// The page structure shared by the problem and playground workspaces: the nav
// bar, then resizable panels on wider screens or one tabbed panel on phones.

interface TabStrip<T extends string> {
  tabs: TabSpec<T>[]
  active: T
  onSelect(id: T): void
  /** At the strip's right end, e.g. the run's verdict. */
  right?: ReactNode
}

/** One of the desktop layout's panels: its tab strip, then its content. */
export function TabbedPanel<T extends string>({ children, ...strip }: TabStrip<T> & { children: ReactNode }) {
  return (
    <PanelShell>
      <PanelHeader {...strip} />
      <div className="min-h-0 flex-1">{children}</div>
    </PanelShell>
  )
}

/** Wider screens: the panels (a react-resizable-panels Group) with gutters around them. */
export function DesktopWorkspace({ nav, overlay, children }: { nav: ReactNode; overlay?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-layer-0">
      {nav}
      <div className="relative min-h-0 flex-1 px-2.5 pb-2.5">
        {children}
        {overlay}
      </div>
    </div>
  )
}

/**
 * Phones: one panel, edge to edge, with every pane's tabs in its strip. All
 * panes stay mounted, so the editor keeps its undo history and cursor.
 */
export function MobileWorkspace<T extends string, P extends string>({
  nav,
  overlay,
  panes,
  pane,
  ...strip
}: TabStrip<T> & {
  nav: ReactNode
  overlay?: ReactNode
  panes: Record<P, ReactNode>
  /** The pane shown. */
  pane: P
}) {
  return (
    <div className="flex h-dvh flex-col bg-layer-0">
      {nav}
      <div className="relative flex min-h-0 flex-1 flex-col bg-layer-2 pb-[env(safe-area-inset-bottom)]">
        <PanelHeader {...strip} />
        <div className="relative min-h-0 flex-1">
          {(Object.entries(panes) as [P, ReactNode][]).map(([id, content]) => (
            <div key={id} className={id === pane ? 'h-full' : 'hidden'}>
              {content}
            </div>
          ))}
        </div>
        {overlay}
      </div>
    </div>
  )
}
