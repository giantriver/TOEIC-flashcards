import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

function progressCollection(userId: string, noteId: string) {
  return collection(db, 'users', userId, 'notes', noteId, 'progress')
}

export async function getStarredCardIds(userId: string, noteId: string): Promise<Set<string>> {
  const snapshot = await getDocs(progressCollection(userId, noteId))
  return new Set(snapshot.docs.filter((item) => item.data().starred === true).map((item) => item.id))
}

export async function setCardStarred(userId: string, noteId: string, cardId: string, starred: boolean) {
  const progressRef = doc(db, 'users', userId, 'notes', noteId, 'progress', cardId)
  if (!starred) {
    await deleteDoc(progressRef)
    return
  }

  await setDoc(progressRef, { starred: true, updatedAt: serverTimestamp() })
}


// Read each source note once, even if it has several labels. Limit concurrent
// queries on mobile and let the library render results as they arrive.
export async function readProgress(
  uid: string, noteIds: string[], receive: (id: string, stars: Set<string> | null) => void,
  cancelled = () => false,
) {
  const pending = [...new Set(noteIds)]
  async function worker() {
    while (pending.length && !cancelled()) {
      const id = pending.pop()!
      const stars = await getStarredCardIds(uid, id).catch(() => null)
      if (!cancelled()) receive(id, stars)
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, pending.length) }, worker))
}
