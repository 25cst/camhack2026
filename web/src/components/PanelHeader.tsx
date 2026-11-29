import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { ChevronDoubleRight } from './icons'

export interface TabSpec<T extends string> {
  id: T
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** Icon colour class, e.g. text-blue-s. */
  iconClass: string
}

interface Props<T extends string> {
  tabs: TabSpec<T>[]
  active: T
  onSelect(id: T): void
  right?: ReactNode
}

/**
 * The grey tab strip at the top of each workspace panel. Tabs that don't fit
 * are clipped and listed behind a small » button, like LeetCode's layout.
 */
export function PanelHeader<T extends string>({ tabs, active, onSelect, right }: Props<T>) {
  const strip = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState<T[]>([])
  const [menuOpen, setMenuOpen] = useState(false)

  /** Tabs not fully inside the visible part of the strip. */
  const measure = useCallback(() => {
    const box = strip.current
    if (!box) return
    const start = box.scrollLeft
    const end = start + box.clientWidth
    const next: T[] = []
    for (const el of box.querySelectorAll<HTMLElement>('[data-tab]')) {
      const left = el.offsetLeft - box.offsetLeft
      if (left < start - 1 || left + el.offsetWidth > end + 1) next.push(el.dataset.tab as T)
    }
    setHidden((prev) => (prev.length === next.length && prev.every((t, i) => t === next[i]) ? prev : next))
  }, [])

  useEffect(() => {
    const box = strip.current
    if (!box) return
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    for (const child of box.children) observer.observe(child)
    return () => observer.disconnect()
  }, [measure, tabs])

  // Keep the active tab in view.
  useEffect(() => {
    const box = strip.current
    const el = box?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!box || !el) return
    const left = el.offsetLeft - box.offsetLeft
    if (left < box.scrollLeft) box.scrollLeft = left
    else if (left + el.offsetWidth > box.scrollLeft + box.clientWidth) {
      box.scrollLeft = left + el.offsetWidth - box.clientWidth
    }
    measure()
  }, [active, measure])

  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const showMenu = menuOpen && hidden.length > 0

  return (
    <div className="relative flex h-9 shrink-0 items-center bg-fill-1 p-1">
      <div
        ref={strip}
        role="tablist"
        onScroll={measure}
        className="flex min-w-0 flex-1 items-center overflow-x-auto scrollbar-none"
      >
        {tabs.map((tab) => {
          const selected = tab.id === active
          // Separators are drawn by .panel-tab in index.css so a hovered tab's
          // background reaches them and they hide.
          return (
            <button
              key={tab.id}
              data-tab={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(tab.id)}
              className={`panel-tab flex h-7 shrink-0 items-center gap-1.5 rounded-[5px] px-2 text-sm whitespace-nowrap hover:bg-fill-3 ${
                selected ? 'font-medium text-label-1' : 'text-label-2 hover:text-label-1'
              }`}
            >
              <tab.icon className={`size-4 ${tab.iconClass}`} />
              {tab.label}
            </button>
          )
        })}
      </div>

      {hidden.length > 0 && (
        <button
          type="button"
          data-overflow-toggle
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={`${hidden.length} more tab${hidden.length > 1 ? 's' : ''}`}
          aria-expanded={showMenu}
          className={`ml-0.5 flex h-7 shrink-0 items-center gap-0.5 rounded-[5px] px-1 text-xs text-label-2 hover:bg-fill-3 hover:text-label-1 ${
            showMenu ? 'bg-fill-3 text-label-1' : ''
          }`}
        >
          <ChevronDoubleRight className="size-3.5" />
          {hidden.length}
        </button>
      )}

      {right && <div className="ml-auto flex shrink-0 items-center">{right}</div>}

      {showMenu && (
        <OverflowMenu
          tabs={tabs.filter((t) => hidden.includes(t.id))}
          active={active}
          onSelect={(id) => {
            setMenuOpen(false)
            onSelect(id)
          }}
          onClose={closeMenu}
        />
      )}
    </div>
  )
}

function OverflowMenu<T extends string>({
  tabs,
  active,
  onSelect,
  onClose,
}: {
  tabs: TabSpec<T>[]
  active: T
  onSelect(id: T): void
  onClose(): void
}) {
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element
      // The toggle button handles its own clicks.
      if (!menu.current?.contains(target) && !target.closest('[data-overflow-toggle]')) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      ref={menu}
      role="menu"
      className="absolute top-full right-1 z-20 mt-1 min-w-36 rounded-lg bg-layer-pop p-1 shadow-[0_4px_16px_rgb(0_0_0/0.5)]"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="menuitem"
          onClick={() => onSelect(tab.id)}
          className={`flex h-8 w-full items-center gap-2 rounded-[5px] px-2 text-sm whitespace-nowrap hover:bg-fill-3 ${
            tab.id === active ? 'font-medium text-label-1' : 'text-label-2 hover:text-label-1'
          }`}
        >
          <tab.icon className={`size-4 ${tab.iconClass}`} />
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function PanelShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`flex h-full min-h-0 flex-col overflow-hidden rounded-lg bg-layer-2 ${className}`}>{children}</div>
}
