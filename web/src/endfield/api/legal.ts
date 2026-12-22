import { api } from '@/lib/api'

export type LegalDocKey = 'terms' | 'privacy' | 'disclaimer'
export type LegalConsentKey = LegalDocKey | 'cross_border'

export interface LegalDocumentDTO {
  key: LegalDocKey
  title: string
  title_en: string
  version: string
  updated_at: string
  effective_date: string
  pending_review: boolean
  content_hash: string
  placeholders?: string[]
  highlights?: string[]
  content?: string
}

export interface LegalDocumentsMeta {
  version: string
  updated_at: string
  effective_date: string
  pending_review: boolean
  documents: LegalDocumentDTO[]
}

export interface LegalConsentRecord {
  id: number
  user_id: number
  doc_key: LegalConsentKey
  doc_version: string
  content_hash: string
  scene: string
  agreed: boolean
  created_at: number
}

export interface UserLegalConsentsState {
  current_version: string
  pending_review: boolean
  needs_reconsent: boolean
  consents: Partial<Record<LegalConsentKey, LegalConsentRecord>>
}

export async function fetchLegalDocuments(): Promise<LegalDocumentsMeta | null> {
  try {
    const res = await api.get('/api/legal/documents', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as LegalDocumentsMeta
    }
  } catch {
    // ignore
  }
  return null
}

export async function fetchLegalDocument(key: LegalDocKey): Promise<LegalDocumentDTO | null> {
  try {
    const res = await api.get(`/api/legal/documents/${encodeURIComponent(key)}`, {
      skipErrorHandler: true,
    })
    if (res.data?.success && res.data?.data) {
      return res.data.data as LegalDocumentDTO
    }
  } catch {
    // ignore
  }
  return null
}

export async function fetchUserLegalConsents(): Promise<UserLegalConsentsState | null> {
  try {
    const res = await api.get('/api/legal/consents', { skipErrorHandler: true })
    if (res.data?.success && res.data?.data) {
      return res.data.data as UserLegalConsentsState
    }
  } catch {
    // ignore
  }
  return null
}

export async function submitLegalConsent(payload: {
  doc_key: LegalConsentKey
  agreed: boolean
  scene?: 'register' | 'upgrade' | 'separate_consent'
}): Promise<{ success?: boolean; message?: string; data?: LegalConsentRecord }> {
  const res = await api.post('/api/legal/consents', payload, { skipErrorHandler: true })
  return res.data
}
