export type PersistenceStatus = 'granted' | 'denied' | 'unsupported';

/** Request persistent storage on browsers that support `navigator.storage.persist()`. */
export async function requestPersistentStorage(): Promise<PersistenceStatus> {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return 'unsupported';
  }
  try {
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) {
        return 'granted';
      }
    }
    if (typeof navigator.storage.persist === 'function') {
      const granted = await navigator.storage.persist();
      return granted ? 'granted' : 'denied';
    }
    return 'unsupported';
  } catch {
    return 'unsupported';
  }
}

/** Check current storage persistence state without prompting. */
export async function getStoragePersistenceStatus(): Promise<PersistenceStatus> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persisted !== 'function'
  ) {
    return 'unsupported';
  }
  try {
    const persisted = await navigator.storage.persisted();
    return persisted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}
