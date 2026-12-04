import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { setSecureStorageAdapter, ISecureStorageAdapter } from '@/src/shared/utils/secureStorage';

function createMemorySecureAdapter(): ISecureStorageAdapter & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async getItem(key: string) {
      return data.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      data.set(key, value);
    },
    async deleteItem(key: string) {
      data.delete(key);
    },
  };
}

describe('useAuthStore persistence', () => {
  let adapter: ReturnType<typeof createMemorySecureAdapter>;

  beforeEach(() => {
    adapter = createMemorySecureAdapter();
    setSecureStorageAdapter(adapter);
    useAuthStore.setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isHydrated: false,
      lastSyncedAt: null,
    });
  });

  afterEach(() => {
    setSecureStorageAdapter(null);
  });

  it('persiste token, perfil e lastSyncedAt e restaura sessão via hydrateAuth', async () => {
    const profile = { id: 'usr-1', name: 'Maria', email: 'maria@bibliago.com' };
    useAuthStore.getState().setUser(profile, 'jwt-token-valido');
    useAuthStore.getState().setLastSyncedAt('2026-06-01T12:00:00.000Z');

    // Simula reinicialização limpando apenas o estado em memória
    useAuthStore.setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isHydrated: false,
      lastSyncedAt: null,
    });

    await useAuthStore.getState().hydrateAuth();

    const restored = useAuthStore.getState();
    expect(restored.isHydrated).toBe(true);
    expect(restored.isAuthenticated).toBe(true);
    expect(restored.token).toBe('jwt-token-valido');
    expect(restored.user).toEqual(profile);
    expect(restored.lastSyncedAt).toBe('2026-06-01T12:00:00.000Z');
  });

  it('remove dados persistidos ao fazer logout', async () => {
    useAuthStore.getState().setUser({ id: 'usr-1', name: 'Maria', email: 'maria@bibliago.com' }, 'jwt-123');
    useAuthStore.getState().logout();

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(adapter.data.size).toBe(0);
  });
});
