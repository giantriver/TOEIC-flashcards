import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { studyDay } from '@/lib/library'
import { parseFlashcards } from '@/lib/flashcardParser'
import { changedCardIds } from '@/lib/reviewProgress'
import { db } from '@/lib/firebase'
import type { Note, NoteInput } from '@/types/note'
import { catalogId } from './useTags'

function noteRef(uid: string, noteId: string) {
  if (noteId === catalogId) throw new Error('找不到這份筆記。')
  return doc(db, 'users', uid, 'notes', noteId)
}

function notesCollection(userId: string) {
  return collection(db, 'users', userId, 'notes')
}

function asNote(id: string, data: Record<string, unknown>): Note {
  const createdAt = (data.createdAt as Note['createdAt']) ?? null
  const updatedAt = (data.updatedAt as Note['updatedAt']) ?? null
  return {
    id,
    tagIds: Array.isArray(data.tagIds) ? data.tagIds.filter(id => typeof id === 'string') : [],
    title: typeof data.title === 'string' ? data.title : '未命名筆記',
    content: typeof data.content === 'string' ? data.content : '',
    createdAt, updatedAt,
    studyDate: studyDay(data.studyDate, (createdAt ?? updatedAt)?.toDate()),
  }
}

export async function getNotes(userId: string): Promise<Note[]> {
  const snapshot = await getDocs(query(notesCollection(userId), orderBy('updatedAt', 'desc')))
  return snapshot.docs.map((item) => asNote(item.id, item.data()))
}

export async function getNote(userId: string, noteId: string): Promise<Note | null> {
  const snapshot = await getDoc(noteRef(userId, noteId))
  return snapshot.exists() ? asNote(snapshot.id, snapshot.data()) : null
}

export async function createNote(userId: string, input: NoteInput): Promise<string> {
  const note = await addDoc(notesCollection(userId), {
    title: input.title.trim(),
    studyDate: input.studyDate,
    content: input.content,
    ...(input.tagIds && { tagIds: input.tagIds }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return note.id
}

export async function updateNote(userId: string, noteId: string, input: NoteInput, originalContent: string) {
  const ref = noteRef(userId, noteId)
  const fields = {
    title: input.title.trim(),
    studyDate: input.studyDate,
    content: input.content,
    ...(input.tagIds && { tagIds: input.tagIds }),
    updatedAt: serverTimestamp(),
  }
  const changes = originalContent === input.content ? []
    : changedCardIds(parseFlashcards(originalContent), parseFlashcards(input.content))
  if (!changes.length) return updateDoc(ref, fields)

  // Read only changed cards. Commit the edited note and its transferred stars
  // together so a failed save never leaves progress on the wrong version.
  await runTransaction(db, async transaction => {
    const saved = await transaction.get(ref)
    if (saved.data()?.content !== originalContent) {
      throw new Error('這份筆記已在其他地方更新。請先保留編輯內容，再重新載入筆記。')
    }
    const previous = await Promise.all(changes.map(({ from }) =>
      transaction.get(doc(ref, 'progress', from))))
    transaction.update(ref, fields)
    previous.forEach((snapshot, index) => {
      const progress = snapshot.data()
      if (progress?.starred !== true) return
      transaction.set(doc(ref, 'progress', changes[index].to), progress, { merge: true })
      transaction.delete(snapshot.ref)
    })
  })
}

export async function removeNote(userId: string, noteId: string) {
  await deleteDoc(noteRef(userId, noteId))
}

export async function updateNoteTags(userId: string, noteId: string, tagIds: string[]) {
  await updateDoc(noteRef(userId, noteId), { tagIds })
}
