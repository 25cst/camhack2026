import type { ReactNode } from 'react'

interface Props {
  icon(props: { className?: string }): ReactNode
  text: string
  /** Phones show just the icon. */
  iconOnlyOnPhones?: boolean
}

/**
 * An 18px icon before 14px text, as in the nav bar buttons and the headers of
 * the lists they open. The icon is placed from the text's baseline, (18px -
 * 10px capitals) / 2 below it, rather than centred in the box: browsers pick
 * different fonts for our font stack (on Linux, Firefox gets Nimbus Sans and
 * Chrome Arial), which put the letters at different heights in the same box.
 */
export function IconLabel({ icon: Icon, text, iconOnlyOnPhones = false }: Props) {
  return (
    <span className="whitespace-nowrap">
      <Icon className="inline-block size-[18px] align-[-4px] text-label-2" />
      <span className={`ml-2 font-medium ${iconOnlyOnPhones ? 'max-sm:hidden' : ''}`}>{text}</span>
    </span>
  )
}
