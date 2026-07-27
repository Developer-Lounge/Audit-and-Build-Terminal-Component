import { create } from 'zustand'

export type OutputKind = 'input' | 'output' | 'error' | 'system'

export interface OutputLine {
  id: string
  kind: OutputKind
  /** For multi-line responses, each entry is one line. */
  lines: string[]
}

export interface TerminalState {
  history: string[]        // command history for ↑/↓ navigation
  historyIndex: number     // -1 = not navigating
  output: OutputLine[]
  pushCommand: (cmd: string) => void
  pushOutput: (lines: string[], kind?: OutputKind) => void
  clearOutput: () => void
  navigateHistory: (direction: 'up' | 'down') => string | null
}

let _nextId = 0
const uid = () => String(++_nextId)

export const useTerminalStore = create<TerminalState>((set, get) => ({
  history: [],
  historyIndex: -1,
  output: [],

  pushCommand(cmd) {
    set((s) => ({
      history: [cmd, ...s.history].slice(0, 100),
      historyIndex: -1,
      output: [
        ...s.output,
        { id: uid(), kind: 'input', lines: [cmd] },
      ],
    }))
  },

  pushOutput(lines, kind = 'output') {
    set((s) => ({
      output: [...s.output, { id: uid(), kind, lines }],
    }))
  },

  clearOutput() {
    set({ output: [] })
  },

  navigateHistory(direction) {
    const { history, historyIndex } = get()
    if (history.length === 0) return null

    let next: number
    if (direction === 'up') {
      next = Math.min(historyIndex + 1, history.length - 1)
    } else {
      next = Math.max(historyIndex - 1, -1)
    }

    set({ historyIndex: next })
    return next === -1 ? '' : history[next]
  },
}))
