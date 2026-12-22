import { useEffect, useRef } from 'react'

export function EndfieldBackdrop() {
  const layerRef = useRef<HTMLDivElement>(null)
  const contourRef = useRef<SVGSVGElement>(null)
  const coordRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches
    if (reducedMotion || coarsePointer) return

    let targetX = window.innerWidth * 0.5
    let targetY = window.innerHeight * 0.35
    let curX = targetX
    let curY = targetY
    let raf = 0

    const paint = () => {
      layer.style.setProperty('--mx', `${curX.toFixed(1)}px`)
      layer.style.setProperty('--my', `${curY.toFixed(1)}px`)

      if (contourRef.current) {
        const dx = (curX / Math.max(1, window.innerWidth) - 0.5) * -22
        const dy = (curY / Math.max(1, window.innerHeight) - 0.5) * -16
        contourRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
      }

      if (coordRef.current) {
        const px = String(Math.round(curX)).padStart(4, '0')
        const py = String(Math.round(curY)).padStart(4, '0')
        coordRef.current.textContent = `PTR // X:${px} Y:${py}`
      }
    }

    const tick = () => {
      curX += (targetX - curX) * 0.14
      curY += (targetY - curY) * 0.14
      const dx = Math.abs(targetX - curX)
      const dy = Math.abs(targetY - curY)
      if (dx < 0.15 && dy < 0.15) {
        curX = targetX
        curY = targetY
        paint()
        raf = 0
        return
      }
      paint()
      raf = requestAnimationFrame(tick)
    }

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      if (!raf) {
        raf = requestAnimationFrame(tick)
      }
    }

    paint()
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      ref={layerRef}
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 z-0 overflow-hidden'
      style={
        {
          '--mx': '50vw',
          '--my': '35vh',
        } as React.CSSProperties
      }
    >
      {/* Base structural coordinate grid */}
      <div className='ef-grid-bg absolute inset-0 opacity-75' />

      {/* Pointer-illuminated tactical grid + signal spotlight */}
      <div
        className='absolute inset-0 transition-opacity duration-300'
        style={{
          background:
            'radial-gradient(460px circle at var(--mx) var(--my), color-mix(in srgb, var(--ef-signal) 10%, transparent), transparent 72%)',
        }}
      />

      {/* Pointer-masked highlighted grid */}
      <div
        className='absolute inset-0'
        style={{
          backgroundImage:
            'linear-gradient(to right, color-mix(in srgb, var(--ef-signal) 26%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--ef-signal) 26%, transparent) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage:
            'radial-gradient(240px circle at var(--mx) var(--my), black 0%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(240px circle at var(--mx) var(--my), black 0%, transparent 100%)',
        }}
      />

      {/* Parallax topographic contour lines */}
      <svg
        ref={contourRef}
        className='absolute -inset-8 h-[calc(100%+4rem)] w-[calc(100%+4rem)] opacity-[0.08] will-change-transform'
        viewBox='0 0 1440 900'
        fill='none'
        preserveAspectRatio='xMidYMid slice'
      >
        <path
          d='M-60 220 C 260 110, 520 340, 860 180 C 1120 60, 1290 210, 1520 140'
          stroke='currentColor'
          strokeWidth='1.2'
        />
        <path
          d='M-60 320 C 280 210, 560 440, 900 280 C 1160 160, 1320 310, 1520 240'
          stroke='currentColor'
          strokeWidth='1'
        />
        <path
          d='M-60 440 C 310 330, 580 540, 940 390 C 1200 280, 1340 420, 1520 360'
          stroke='currentColor'
          strokeWidth='1'
        />
        <path
          d='M-60 660 C 240 540, 620 760, 980 610 C 1240 500, 1360 640, 1520 590'
          stroke='currentColor'
          strokeWidth='1.2'
        />
        <circle cx='1180' cy='210' r='140' stroke='currentColor' strokeWidth='0.8' strokeDasharray='4 6' />
        <circle cx='1180' cy='210' r='220' stroke='currentColor' strokeWidth='0.6' />
      </svg>

      {/* Bottom-right live pointer telemetry */}
      <div className='fixed right-4 bottom-3 hidden items-center gap-3 border border-[var(--ef-rule)] bg-[var(--ef-panel)]/85 px-2.5 py-1 backdrop-blur-xs sm:flex'>
        <span className='inline-block size-1.5 bg-[var(--ef-signal)]' />
        <span ref={coordRef} className='ef-mono text-[10px] tracking-widest text-[var(--ef-ink-2)]'>
          PTR // X:0640 Y:0350
        </span>
      </div>
    </div>
  )
}
