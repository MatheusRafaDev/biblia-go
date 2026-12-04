import { create } from 'zustand';
import { api } from '../api/client';
import { secureStorage } from '../utils/secureStorage';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

const STORAGE_KEYS = {
  TOKEN: 'biblia_go_auth_token',
  USER: 'biblia_go_auth_user',
  LAST_SYNCED_AT: 'biblia_go_last_synced_at',
} as const;

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  lastSyncedAt: string | null;
  setUser: (user: UserProfile | null, token: string | null) => void;
  logout: () => void;
  setLastSyncedAt: (timestamp: string | null) => void;
  hydrateAuth: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isHydrated: false,
  lastSyncedAt: null,

  setUser: (user, token) => {
    api.setAuthToken(token);
    set({ user, token, isAuthenticated: Boolean(user && token) });

    if (user && token) {
      void secureStorage.setItem(STORAGE_KEYS.TOKEN, token);
      void secureStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    } else {
      void secureStorage.deleteItem(STORAGE_KEYS.TOKEN);
      void secureStorage.deleteItem(STORAGE_KEYS.USER);
    }
  },

  logout: () => {
    api.setAuthToken(null);
    set({ user: null, token: null, isAuthenticated: false, lastSyncedAt: null });
    void secureStorage.deleteItem(STORAGE_KEYS.TOKEN);
    void secureStorage.deleteItem(STORAGE_KEYS.USER);
    void secureStorage.deleteItem(STORAGE_KEYS.LAST_SYNCED_AT);
  },

  setLastSyncedAt: (lastSyncedAt) => {
    set({ lastSyncedAt });
    if (lastSyncedAt) {
      void secureStorage.setItem(STORAGE_KEYS.LAST_SYNCED_AT, lastSyncedAt);
    } else {
      void secureStorage.deleteItem(STORAGE_KEYS.LAST_SYNCED_AT);
    }
  },

  hydrateAuth: async () => {
    try {
      const [storedToken, storedUserRaw, storedLastSyncedAt] = await Promise.all([
        secureStorage.getItem(STORAGE_KEYS.TOKEN),
        secureStorage.getItem(STORAGE_KEYS.USER),
        secureStorage.getItem(STORAGE_KEYS.LAST_SYNCED_AT),
      ]);

      if (storedToken && storedUserRaw) {
        const parsedUser = JSON.parse(storedUserRaw) as UserProfile;
        if (parsedUser && parsedUser.id && parsedUser.email) {
          api.setAuthToken(storedToken);
          set({
            user: parsedUser,
            token: storedToken,
            isAuthenticated: true,
            lastSyncedAt: storedLastSyncedAt ?? null,
            isHydrated: true,
          });
          return;
        }
      }
    } catch {
      // Corrupt persisted state: clear cleanly
      await Promise.all([
        secureStorage.deleteItem(STORAGE_KEYS.TOKEN),
        secureStorage.deleteItem(STORAGE_KEYS.USER),
      ]);
    }

    api.setAuthToken(null);
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isHydrated: true,
    });
  },

  refreshSession: async () => {
    const state = useAuthStore.getState();
    if (!state.isAuthenticated || !state.token) {
      return false;
    }

    try {
      const refreshed = await api.refreshToken();
      useAuthStore.getState().setUser(refreshed.user, refreshed.token);
      return true;
    } catch {
      // If HTTP 401 occurred, ApiClient's onUnauthorized handler already triggered logout().
      // If offline/timeout, keep existing local session intact.
      return false;
    }
  },
}));

// Automatically sign out when any authenticated API call returns HTTP 401 (expired/invalid token)
api.setUnauthorizedHandler(() => {
  useAuthStore.getState().logout();
});
