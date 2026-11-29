import type { ReactNode } from 'react'
import { Link, type To } from 'react-router-dom'
import { IconLabel } from '../components/IconLabel'
import { CloseIcon } from '../components/icons'

interface Props {
  open: boolean
  /** The header's icon and text: the same as the nav bar button that opens it. */
  icon(props: { className?: string }): ReactNode
  title: string
  /** Where the title links to, if anywhere. */
  titleLink?: To
  onClose(): void
  /** Everything below the header. */
  children: ReactNode
}

/**
 * A list sliding in over the left of the workspace (the playground's projects,
 * the problem list), over a dimmed backdrop: a click on it closes the list.
 * Escape is left to the list, which may have a menu to close first.
 */
export function Drawer({ open, icon, title, titleLink, onClose, children }: Props) {
  return (
    <div className={`absolute inset-0 z-30 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <aside
        role="dialog"
        aria-label={title}
        inert={!open}
        className={`absolute inset-y-0 left-0 flex w-[340px] max-w-[calc(100%-48px)] flex-col bg-layer-2 shadow-[4px_0_24px_rgb(0_0_0/0.5)] transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-11 shrink-0 items-center border-b border-border pr-1.5 pl-4">
          {titleLink ? (
            <Link to={titleLink} className="text-label-1 hover:underline">
              <IconLabel icon={icon} text={title} />
            </Link>
          ) : (
            <h2 className="text-label-1">
              <IconLabel icon={icon} text={title} />
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            title="Close (Esc)"
            className="ml-auto flex size-8 items-center justify-center rounded-[5px] text-label-2 hover:bg-fill-3 hover:text-label-1"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
        {children}
      </aside>
    </div>
  )
}
