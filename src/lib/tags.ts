export const colors = {
  blue: '藍色', green: '綠色', purple: '紫色', orange: '橘色', rose: '玫瑰色', slate: '灰色',
}
export interface Tag {
  id: string
  name: string
  color: keyof typeof colors
}

export const normalize = (text: string) => text.trim().normalize('NFKC').toLowerCase()

export function readTags(value: unknown): Tag[] {
  if (!Array.isArray(value)) return []
  return value.filter(tag => tag && typeof tag.id === 'string' && typeof tag.name === 'string'
    && Object.prototype.hasOwnProperty.call(colors, tag.color))
}

export function changeTags(tags: Tag[], tag: Tag, action: 'create' | 'edit' | 'remove') {
  const rest = tags.filter(item => item.id !== tag.id)
  if (action === 'remove') return rest
  if (action === 'edit' && rest.length === tags.length) throw new Error('標籤已被刪除。')
  const name = tag.name.trim()
  if (!name) throw new Error('請輸入標籤名稱。')
  if (rest.some(item => normalize(item.name) === normalize(name))) throw new Error('已有同名標籤。')
  const updated = { ...tag, name }
  return action === 'create' ? [...rest, updated] : tags.map(item => item.id === tag.id ? updated : item)
}

export function tagsFor(ids: string[], tags: Tag[]) {
  return tags.filter(tag => ids.includes(tag.id))
}

export function matchesSearch(note: {title: string; content: string}, tags: Tag[], query: string) {
  const term = normalize(query)
  return !term || normalize(note.title).includes(term) || tags.some(t => normalize(t.name).includes(term))
    || normalize(note.content).includes(term)
}
