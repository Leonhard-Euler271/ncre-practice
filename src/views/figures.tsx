import { useState, useRef } from 'preact/hooks'
import { ZoomIn, ZoomOut, BookOpen } from 'lucide-preact'
import { library } from '../bank/personal'
import { refLabel, type LocalSource } from '../core/pack'
export function Figure({ data, alt }: { data: string; alt: string }) {
  const [zoom, enable] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const toggle = () => {
    enable(!zoom)
    if (frame.current) frame.current.scrollLeft = 0
  }
  return (
    <div class="image-frame">
      <button class="link" aria-pressed={zoom} onClick={toggle}>
        {zoom ? <ZoomOut size={16} /> : <ZoomIn size={16} />} {zoom ? '适应宽度' : '放大查看'}
      </button>
      <div
        ref={frame}
        class={'book-figure' + (zoom ? ' zoom-figure' : '')}
        role="region"
        tabIndex={zoom ? 0 : undefined}
        aria-label={alt}
      >
        <img src={'data:image/webp;base64,' + data} alt={alt} />
      </div>
    </div>
  )
}

export function BookLinks({ source }: { source: LocalSource }) {
  if (!library.embedded || location.protocol !== 'file:') return null
  return (
    <div class="l-actions book-links">
      {source.refs.map((ref) => {
        const [v, , p] = ref
        return (
          <a
            class="link"
            href={'./资料导航.html' + (p ? '?page=' + p : '') + '#' + v}
            rel="noopener"
            target="_blank"
          >
            <BookOpen size={15} />
            {refLabel(ref)} · 原资料
          </a>
        )
      })}
    </div>
  )
}
