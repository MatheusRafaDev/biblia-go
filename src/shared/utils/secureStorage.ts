export interface ISecureStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

const memoryFallback = new Map<string, string>();

interface ExpoSecureStoreModule {
  isAvailableAsync?: () => Promise<boolean>;
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

async function getNativeSecureStore(): Promise<ExpoSecureStoreModule | null> {
  // Never attempt native SecureStore in web browsers or Node test runners
  if (typeof window !== 'undefined' && typeof window.document !== 'undefined') {
    return null;
  }
  if (typeof process !== 'undefined' && process.env?.VITEST) {
    return null;
  }

  try {
    const mod = (await import('expo-secure-store')) as unknown as ExpoSecureStoreModule;
    if (typeof mod.isAvailableAsync === 'function') {
      const available = await mod.isAvailableAsync();
      if (!available) return null;
    }
    if (typeof mod.getItemAsync === 'function' && typeof mod.setItemAsync === 'function') {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

function getWebStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Storage access blocked (e.g. private browsing)
  }
  return null;
}

const defaultAdapter: ISecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const nativeStore = await getNativeSecureStore();
    if (nativeStore) {
      try {
        return await nativeStore.getItemAsync(key);
      } catch {
        // Fall through
      }
    }

    const webStorage = getWebStorage();
    if (webStorage) {
      return webStorage.getItem(key);
    }

    return memoryFallback.get(key) ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    const nativeStore = await getNativeSecureStore();
    if (nativeStore) {
      try {
        await nativeStore.setItemAsync(key, value);
        return;
      } catch {
        // Fall through
      }
    }

    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.setItem(key, value);
      return;
    }

    memoryFallback.set(key, value);
  },

  async deleteItem(key: string): Promise<void> {
    const nativeStore = await getNativeSecureStore();
    if (nativeStore) {
      try {
        await nativeStore.deleteItemAsync(key);
        return;
      } catch {
        // Fall through
      }
    }

    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.removeItem(key);
      return;
    }

    memoryFallback.delete(key);
  },
};

let activeAdapter: ISecureStorageAdapter = defaultAdapter;

export function setSecureStorageAdapter(adapter: ISecureStorageAdapter | null): void {
  activeAdapter = adapter ?? defaultAdapter;
}

export const secureStorage: ISecureStorageAdapter = {
  getItem: (key) => activeAdapter.getItem(key),
  setItem: (key, value) => activeAdapter.setItem(key, value),
  deleteItem: (key) => activeAdapter.deleteItem(key),
};
