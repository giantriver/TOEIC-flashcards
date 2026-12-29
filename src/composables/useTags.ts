import { ref, watch } from 'vue'
import { doc, getDoc, onSnapshot, runTransaction } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { useAuth } from './useAuth'
import { changeTags, readTags, type Tag } from '@/lib/tags'

// No updatedAt field: this private catalog is excluded from the ordered notes query.
export const catalogId = '_tagCatalog'

export async function getTags(uid: string) {
  const snapshot = await getDoc(doc(db, 'users', uid, 'notes', catalogId))
  return readTags(snapshot.data()?.tags)
}

export function useTags() {
  const { user } = useAuth()
  const tags = ref<Tag[]>([])
  const ready = ref(false)
  const failed = ref(false)
  function catalog(uid: string) {
    return doc(db, 'users', uid, 'notes', catalogId)
  }

  watch(() => user.value?.uid, (uid, _, cleanup) => {
    tags.value = []
    ready.value = failed.value = false
    if (!uid) return
    cleanup(onSnapshot(catalog(uid), snapshot => {
      tags.value = readTags(snapshot.data()?.tags)
      ready.value = true
    }, () => {
      failed.value = true
      ready.value = false
    }))
  }, { immediate: true })

  async function change(tag: Tag, action: 'create' | 'edit' | 'remove') {
    if (!user.value || !ready.value) throw new Error('標籤尚未載入。')
    const target = catalog(user.value.uid)
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(target)
      const updated = changeTags(readTags(snapshot.data()?.tags), tag, action)
      transaction.set(target, { tags: updated })
    })
  }
  return { tags, ready, failed, change }
}
