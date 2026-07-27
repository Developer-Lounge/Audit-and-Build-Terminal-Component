import {
  useEffect,
  useRef,
  useState,
  useCallback,
  type KeyboardEvent,
} from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTerminalStore, type OutputLine } from '../store/terminalStore'
import { useTypewriter } from '../hooks/useTypewriter'

// ---------------------------------------------------------------------------
// Command registry
// ---------------------------------------------------------------------------

const COMMANDS: Record<string, string[]> = {
  whoami: [
    "I'm a frontend developer obsessed with fluid interfaces and honest motion.",
    'Comfortable from component architecture to the pixel — happiest at the seams.',
    'Currently building things that move, breaking things that deserve it.',
  ],
  'ls projects': [
    'drwxr-xr-x  Koodi-NG      — AI-Powered voice banking systems for rural areas(koodi.com.ng).',
    'drwxr-xr-x  ED-Library     — Ed-tech platform for Rivers State University.(ed-library.app).',
    'drwxr-xr-x  Profile Terminal     — Interactive fake terminal with animated commands offering a stylish, accessible CLI interface to showcase projects and contact info seamlessly.',
    'drwxr-xr-x  Oga.work       — Artisans and skilled professionals marketplace built for West Africa(Still under production).',
  ],
  'cat contact.txt': [
    '──────────────────────────────────',
    '  email  : thedavidpeter0511@gmail.com',
    '  github : github.com/Developer-Lounge',
    '  discord: discord.com/users/1159183948233056256',
    '  linkedin: linkedin.com/in/david-peter-9b860b179/',
    '  wakatime: wakatime.com/@_0xD5L',
    '──────────────────────────────────',
  ],
  help: [
    'Available commands:',
    '  whoami          → who built this',
    '  ls projects     → list projects',
    '  cat contact.txt → show contact info',
    '  help            → this menu',
    '  clear           → wipe the terminal',
  ],
}

function resolveCommand(raw: string): { lines: string[]; kind: 'output' | 'error' } {
  const cmd = raw.trim().toLowerCase()
  if (cmd === '') return { lines: [], kind: 'output' }
  if (cmd === 'clear') return { lines: [], kind: 'output' } // handled by caller
  if (COMMANDS[cmd]) return { lines: COMMANDS[cmd], kind: 'output' }
  return {
    lines: [`command not found: ${raw.trim()}`],
    kind: 'error',
  }
}

// ---------------------------------------------------------------------------
// Typewriter output line
// ---------------------------------------------------------------------------

interface TypewriterLineProps {
  text: string
  speed?: number
  onDone?: () => void
  isLast: boolean
}

function TypewriterLine({ text, speed = 55, onDone, isLast }: TypewriterLineProps) {
  const { displayed, done } = useTypewriter(text, { speed, onComplete: onDone })
  return (
    <span style={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
      {displayed}
      {isLast && !done && <span className="terminal-cursor" aria-hidden="true" />}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Output block — renders a full OutputLine entry
// ---------------------------------------------------------------------------

interface OutputBlockProps {
  entry: OutputLine
  prompt: string
  isLatest: boolean
  onAllDone?: () => void
}

function OutputBlock({ entry, prompt, isLatest, onAllDone }: OutputBlockProps) {
  const [revealedCount, setRevealedCount] = useState(
    // Input lines and error lines with a single entry reveal instantly
    entry.kind === 'input' ? entry.lines.length : 0,
  )

  const advanceLine = useCallback(() => {
    setRevealedCount((c) => {
      const next = c + 1
      if (next >= entry.lines.length) onAllDone?.()
      return next
    })
  }, [entry.lines.length, onAllDone])

  // Non-typewritten kinds — show immediately
  useEffect(() => {
    if (entry.kind !== 'output') {
      setRevealedCount(entry.lines.length)
      if (entry.lines.length === 0) onAllDone?.()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (entry.kind === 'input') {
    return (
      <div
        style={{
          color: 'var(--term-prompt)',
          fontFamily: 'var(--term-font)',
          fontSize: '0.875rem',
          lineHeight: '1.6',
          marginBottom: '0.1rem',
        }}
      >
        <span style={{ opacity: 0.5 }}>{prompt} </span>
        {entry.lines[0]}
      </div>
    )
  }

  if (entry.kind === 'error') {
    return (
      <div
        style={{
          color: 'var(--term-error)',
          fontFamily: 'var(--term-font)',
          fontSize: '0.875rem',
          lineHeight: '1.6',
          marginBottom: '0.5rem',
        }}
        role="alert"
      >
        {entry.lines[0]}
      </div>
    )
  }

  // kind === 'output' — typewriter, line by line
  const visibleLines = entry.lines.slice(0, revealedCount + 1)

  return (
    <div
      style={{
        color: 'var(--term-text)',
        fontFamily: 'var(--term-font)',
        fontSize: '0.875rem',
        lineHeight: '1.7',
        marginBottom: '0.6rem',
      }}
    >
      {visibleLines.map((line, i) => {
        const isCurrentLine = i === revealedCount
        const isAnimating = isLatest && isCurrentLine && i < entry.lines.length
        if (!isAnimating) {
          return (
            <span
              key={i}
              style={{ display: 'block', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
            >
              {line}
            </span>
          )
        }
        return (
          <TypewriterLine
            key={i}
            text={line}
            speed={55}
            isLast={i === entry.lines.length - 1}
            onDone={i < entry.lines.length - 1 ? advanceLine : onAllDone}
          />
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Terminal window
// ---------------------------------------------------------------------------

const PROMPT = 'visitor@portfolio:~$'

export default function Terminal() {
  const { output, pushCommand, pushOutput, clearOutput, navigateHistory } =
    useTerminalStore()

  const [inputValue, setInputValue] = useState('')
  const [inputLocked, setInputLocked] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom whenever output changes
  useEffect(() => {
    const el = outputRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [output])

  // Keep input focused when clicking anywhere in terminal
  const focusInput = () => inputRef.current?.focus()

  const handleOutputDone = useCallback(() => {
    setInputLocked(false)
  }, [])

  const handleSubmit = useCallback(() => {
    const raw = inputValue.trim()
    setInputValue('')

    if (raw === '') return

    pushCommand(raw)

    if (raw.toLowerCase() === 'clear') {
      clearOutput()
      return
    }

    const { lines, kind } = resolveCommand(raw)

    if (lines.length === 0) return

    setInputLocked(true)
    pushOutput(lines, kind)
  }, [inputValue, pushCommand, pushOutput, clearOutput])

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (!inputLocked) handleSubmit()
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      const val = navigateHistory('up')
      if (val !== null) setInputValue(val)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const val = navigateHistory('down')
      if (val !== null) setInputValue(val)
    }
  }

  return (
    <motion.div
      ref={containerRef}
      onClick={focusInput}
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{
        width: '100%',
        maxWidth: '720px',
        background: 'var(--term-bg)',
        border: '1px solid var(--term-border)',
        borderRadius: 'var(--term-radius)',
        boxShadow:
          '0 0 0 1px var(--term-border), 0 0 32px rgba(0,220,180,0.06), 0 24px 64px rgba(0,0,0,0.6)',
        overflow: 'hidden',
        cursor: 'text',
        fontFamily: 'var(--term-font)',
      }}
      role="region"
      aria-label="Interactive terminal"
    >
      {/* Title bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 16px',
          background: 'var(--term-surface)',
          borderBottom: '1px solid var(--term-border)',
          userSelect: 'none',
        }}
      >
        {/* macOS-style dots */}
        <span
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: 'var(--term-dot-red)',
            display: 'inline-block',
          }}
        />
        <span
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: 'var(--term-dot-yellow)',
            display: 'inline-block',
          }}
        />
        <span
          style={{
            width: '12px',
            height: '12px',
            borderRadius: '50%',
            background: 'var(--term-dot-green)',
            display: 'inline-block',
          }}
        />
        <span
          style={{
            marginLeft: 'auto',
            fontSize: '0.72rem',
            color: 'var(--term-text-dim)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          portfolio — bash
        </span>
      </div>

      {/* Output region */}
      <div
        ref={outputRef}
        className="terminal-scrollbar"
        aria-live="polite"
        aria-atomic="false"
        aria-relevant="additions"
        style={{
          padding: '16px 20px 8px',
          minHeight: '220px',
          maxHeight: '420px',
          overflowY: 'auto',
          background: 'var(--term-bg)',
        }}
      >
        {/* Boot message */}
        {output.length === 0 && (
          <div
            style={{
              color: 'var(--term-text-dim)',
              fontSize: '0.8rem',
              lineHeight: '1.7',
              marginBottom: '12px',
            }}
          >
            <span style={{ color: 'var(--term-prompt)', fontWeight: 700 }}>
              portfolio shell v1.0.0
            </span>
            {'\n'}Type <span style={{ color: 'var(--term-info)' }}>help</span> to see
            available commands.
          </div>
        )}

        <AnimatePresence initial={false}>
          {output.map((entry, idx) => {
            const isLatest = idx === output.length - 1
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <OutputBlock
                  entry={entry}
                  prompt={PROMPT}
                  isLatest={isLatest}
                  onAllDone={isLatest ? handleOutputDone : undefined}
                />
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      {/* Input row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 20px 14px',
          borderTop: '1px solid var(--term-border)',
          background: 'var(--term-bg)',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            color: 'var(--term-prompt)',
            fontSize: '0.875rem',
            fontFamily: 'var(--term-font)',
            flexShrink: 0,
            opacity: inputLocked ? 0.3 : 1,
            transition: 'opacity 0.2s',
          }}
        >
          {PROMPT}
        </span>

        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <input
            ref={inputRef}
            aria-label="Terminal command input"
            value={inputValue}
            onChange={(e) => !inputLocked && setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={inputLocked}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--term-text)',
              fontFamily: 'var(--term-font)',
              fontSize: '0.875rem',
              caretColor: 'var(--term-prompt)',
              padding: 0,
              opacity: inputLocked ? 0.25 : 1,
              transition: 'opacity 0.2s',
            }}
          />
          {/* Blinking cursor overlay when input is empty and active */}
          {inputValue === '' && !inputLocked && (
            <span
              className="terminal-cursor"
              aria-hidden="true"
              style={{ position: 'absolute', left: 0, top: '1px', pointerEvents: 'none' }}
            />
          )}
        </div>
      </div>
    </motion.div>
  )
}
