import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { SITE_NAME } from '../config'
import { Logo } from './icons'

function NavTab({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `relative flex h-full items-center text-[15px] ${
          isActive
            ? 'text-label-1 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-t after:bg-label-1'
            : 'text-label-2 hover:text-label-1'
        }`
      }
    >
      {children}
    </NavLink>
  )
}

export function SiteNav() {
  return (
    <header className="sticky top-0 z-10 h-[50px] border-b border-divider bg-layer-nav">
      <nav className="flex h-full items-center gap-6 px-4 sm:px-6">
        <Link to="/" aria-label={SITE_NAME} className="flex items-center gap-2">
          <Logo className="size-[22px] -translate-y-0.5" />
          {/* Narrow screens: just the logo, so the tabs fit on one line. */}
          <span className="hidden whitespace-nowrap text-lg font-medium tracking-tight text-label-1 md:inline">
            {SITE_NAME}
          </span>
        </Link>
        <NavTab to="/">Learn</NavTab>
        <NavTab to="/problems">Problems</NavTab>
        <NavTab to="/playground">Playground</NavTab>
        <NavTab to="/settings">Settings</NavTab>
      </nav>
    </header>
  )
}
