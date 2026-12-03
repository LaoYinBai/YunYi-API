// Endfield mechanical motion utilities (adapted from endfield-ui-skill/assets/fx.js)

export const EF_MECH = 'cubic-bezier(0.7, 0, 0.2, 1)'
export const EF_SNAP = 'cubic-bezier(0.16, 1, 0.3, 1)'

const running = new WeakMap<HTMLElement, { frame: number; final: string }>()

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const randomGlyph = (ch: string): string => {
  if (/\d/.test(ch)) return String(Math.floor(Math.random() * 10))
  if (/[A-Za-z]/.test(ch)) {
    const base = ch < 'a' ? 65 : 97
    return String.fromCharCode(base + Math.floor(Math.random() * 26))
  }
  return ch
}

export function scrambleElement(el: HTMLElement | null, durationMs = 420) {
  if (!el || prefersReducedMotion()) return
  const prev = running.get(el)
  if (prev) {
    cancelAnimationFrame(prev.frame)
    el.textContent = prev.final
  }
  const final = el.dataset.fxValue || el.textContent || ''
  if (!/[0-9A-Za-z]/.test(final)) return
  el.dataset.fxValue = final

  const started = performance.now()
  const prevMinWidth = el.style.minWidth
  const rectWidth = el.getBoundingClientRect().width
  if (rectWidth > 0) {
    el.style.minWidth = `${Math.ceil(rectWidth)}px`
  }
  const state = { frame: 0, final }
  running.set(el, state)

  const step = (now: number) => {
    const progress = Math.min(1, (now - started) / durationMs)
    const locked = Math.floor(progress * final.length)
    let out = final.slice(0, locked)
    for (let i = locked; i < final.length; i++) {
      out += randomGlyph(final[i])
    }
    el.textContent = out
    if (progress < 1) {
      state.frame = requestAnimationFrame(step)
    } else {
      el.textContent = final
      el.style.minWidth = prevMinWidth
      running.delete(el)
    }
  }
  state.frame = requestAnimationFrame(step)
}

export function toggleThemeWithReveal(
  event: React.MouseEvent<HTMLElement>,
  applyTheme: () => void
) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>
      finished: Promise<void>
    }
  }
  if (prefersReducedMotion() || !doc.startViewTransition) {
    applyTheme()
    return
  }

  const rect = event.currentTarget.getBoundingClientRect()
  const x = event.clientX || rect.left + rect.width / 2
  const y = event.clientY || rect.top + rect.height / 2
  const r = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  )

  const transition = doc.startViewTransition(applyTheme)
  void transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`],
      },
      {
        duration: Math.max(260, Math.min(580, r / 3)),
        easing: EF_MECH,
        pseudoElement: '::view-transition-new(root)',
      }
    )
  })
}
