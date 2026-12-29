import type { Timestamp } from 'firebase/firestore'

export interface Note {
  id: string
  tagIds: string[]
  title: string
  studyDate: string
  content: string
  createdAt?: Timestamp | null
  updatedAt?: Timestamp | null
}

export interface NoteInput {
  tagIds?: string[]
  title: string
  studyDate: string
  content: string
}

