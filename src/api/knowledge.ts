import request from './request'

export interface KnowledgeDoc {
  id: number
  title: string
  category: string
  sourceType: string
  sourceUri?: string
  city?: string
  district?: string
  status: number
  chunkCount: number
  version: number
  errorMsg?: string
  createTime?: string
  updateTime?: string
}

export interface KnowledgeHit {
  docId: number
  title: string
  category: string
  city?: string
  district?: string
  chunkIndex: number
  content: string
  source?: string
  score?: number
}

export function listKnowledgeDocs(page = 1, size = 20) {
  return request.get('/admin/knowledge/documents', { params: { page, size } })
}

export function uploadKnowledgeDoc(file: File, meta: {
  title?: string
  category?: string
  city?: string
  district?: string
}) {
  const form = new FormData()
  form.append('file', file)
  if (meta.title) form.append('title', meta.title)
  if (meta.category) form.append('category', meta.category)
  if (meta.city) form.append('city', meta.city)
  if (meta.district) form.append('district', meta.district)
  return request.post('/admin/knowledge/documents', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export function reindexKnowledgeDoc(id: number) {
  return request.post(`/admin/knowledge/documents/${id}/reindex`)
}

export function deleteKnowledgeDoc(id: number) {
  return request.delete(`/admin/knowledge/documents/${id}`)
}

export function searchKnowledge(query: string, city?: string, category?: string, topK = 5) {
  return request.post('/admin/knowledge/search', null, {
    params: { q: query, city, category, topK },
  })
}
