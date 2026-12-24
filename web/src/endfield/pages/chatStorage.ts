import type { PlaygroundSearchResult } from '../api'

export interface ChatMsg {
  id: number
  role: 'user' | 'assistant'
  content: string
  images?: string[]
  reasoning?: string
  model?: string
  group?: string
  meta?: string
  sources?: PlaygroundSearchResult[]
}

export interface ChatSession {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  pinned?: boolean
  messages: ChatMsg[]
}

const STORAGE_KEY = 'yunyi_playground_chats_v1'
const MAX_SESSIONS = 30

export function makeSessionId(): string {
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function createEmptySession(title = '新对话'): ChatSession {
  const now = Date.now()
  return {
    id: makeSessionId(),
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

export function deriveSessionTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (!cleaned) return '新对话'
  return cleaned.length > 22 ? `${cleaned.slice(0, 22)}…` : cleaned
}

export function loadChatSessions(): ChatSession[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((s): s is ChatSession => Boolean(s && typeof s.id === 'string' && Array.isArray(s.messages)))
      .slice(0, MAX_SESSIONS)
  } catch {
    return []
  }
}

export function sortChatSessions(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
    return b.updatedAt - a.updatedAt
  })
}

export function saveChatSessions(sessions: ChatSession[]): void {
  if (typeof window === 'undefined') return
  const trimmed = sortChatSessions(sessions.filter((s) => s.messages.length > 0)).slice(
    0,
    MAX_SESSIONS
  )
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // If base64 images exceed localStorage quota, persist text-only history gracefully
    try {
      const stripped = trimmed.map((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.images ? { ...m, images: undefined } : m)),
      }))
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped))
    } catch {
      // Ignore storage quota errors silently
    }
  }
}
