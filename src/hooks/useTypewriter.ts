import { useState, useEffect, useRef } from 'react'

interface UseTypewriterOptions {
  /** Characters per second. Default 60. */
  speed?: number
  /** Called once typing is fully done. */
  onComplete?: () => void
}

interface UseTypewriterResult {
  displayed: string
  done: boolean
}

/**
 * Streams `text` character-by-character at `speed` chars/sec.
 * Re-runs whenever `text` changes. Pass an empty string to reset.
 */
export function useTypewriter(
  text: string,
  { speed = 60, onComplete }: UseTypewriterOptions = {},
): UseTypewriterResult {
  const [index, setIndex] = useState(0)
  const onCompleteRef = useRef(onComplete)
  onCompleteRef.current = onComplete

  useEffect(() => {
    setIndex(0)
  }, [text])

  useEffect(() => {
    if (index >= text.length) {
      if (text.length > 0) onCompleteRef.current?.()
      return
    }
    const delay = 1000 / speed
    const id = setTimeout(() => setIndex((i) => i + 1), delay)
    return () => clearTimeout(id)
  }, [index, text, speed])

  return {
    displayed: text.slice(0, index),
    done: index >= text.length,
  }
}
