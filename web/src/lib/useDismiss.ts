import { useEffect, type RefObject } from 'react'

/**
 * Closes a popup menu: on a press outside it, and on Escape unless `escape`
 * is false. Presses on an element matching `toggle` are ignored, since the
 * button that opens the menu handles its own clicks.
 */
export function useDismiss(
  menu: RefObject<HTMLElement | null>,
  toggle: string,
  onClose: () => void,
  { escape = true }: { escape?: boolean } = {},
) {
  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element
      if (!menu.current?.contains(target) && !target.closest(toggle)) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', onPointer)
    if (escape) document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu, toggle, onClose, escape])
}
