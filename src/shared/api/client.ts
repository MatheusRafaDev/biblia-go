import {
  AuthResponse,
  AuthResponseSchema,
  RagChatResponse,
  RagChatResponseSchema,
  SemanticSearchResult,
  SemanticSearchResultSchema,
  SyncPayload,
  SyncPayloadSchema,
  SyncResponse,
  SyncResponseSchema,
} from './types';
import { z } from 'zod';

export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

export class ApiUnauthorizedError extends Error {
  public readonly status = 401;
  constructor(message = 'Sessão expirada. Faça login novamente.') {
    super(message);
    this.name = 'ApiUnauthorizedError';
  }
}

export class ApiTimeoutError extends Error {
  constructor(message = 'Tempo limite de conexão esgotado. Verifique sua internet e tente novamente.') {
    super(message);
    this.name = 'ApiTimeoutError';
  }
}

export interface ApiUrlResolverEnv {
  explicitUrl?: string;
  expoHostUri?: string | null;
  platformOs?: string;
}

/**
 * Resolves the API base URL cleanly across Web, Android/iOS physical devices (via Expo hostUri),
 * Android emulator, and local development.
 */
export function resolveDefaultApiUrl(override?: ApiUrlResolverEnv): string {
  const explicitUrl = override?.explicitUrl ?? process.env.EXPO_PUBLIC_API_URL;
  if (explicitUrl && explicitUrl.trim().length > 0) {
    return explicitUrl.trim().replace(/\/+$/, '');
  }

  let expoHostUri = override?.expoHostUri;
  if (expoHostUri === undefined && typeof process !== 'undefined' && !process.env?.VITEST) {
    try {
      // Dynamic require avoids hard crash in non-Expo Node test environments
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Constants = require('expo-constants').default as {
        expoConfig?: { hostUri?: string };
        manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } };
      };
      expoHostUri =
        Constants?.expoConfig?.hostUri ??
        Constants?.manifest2?.extra?.expoGo?.debuggerHost ??
        null;
    } catch {
      expoHostUri = null;
    }
  }

  if (expoHostUri) {
    const host = expoHostUri.split(':')[0]?.trim();
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:3333/api`;
    }
  }

  let platformOs = override?.platformOs;
  if (platformOs === undefined && typeof process !== 'undefined' && !process.env?.VITEST) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Platform } = require('react-native') as { Platform?: { OS?: string } };
      platformOs = Platform?.OS;
    } catch {
      platformOs = undefined;
    }
  }

  if (platformOs === 'android') {
    return 'http://10.0.2.2:3333/api';
  }

  return 'http://localhost:3333/api';
}

export interface IApiClient {
  login(email: string, password: string): Promise<AuthResponse>;
  register(name: string, email: string, password: string): Promise<AuthResponse>;
  refreshToken(): Promise<AuthResponse>;
  changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; token?: string }>;
  logoutAll(keepCurrentSession?: boolean): Promise<{ success: boolean; message: string; token?: string }>;
  forgotPassword(email: string): Promise<{ success: boolean; message: string; devResetCode?: string }>;
  resetPassword(
    email: string,
    resetCode: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }>;
  deleteAccount(password: string): Promise<{ deleted: boolean; message: string }>;
  semanticSearch(query: string, limit?: number): Promise<SemanticSearchResult[]>;
  askAiAssistant(question: string, contextPassage?: string): Promise<RagChatResponse>;
  syncCloudProgress(payload: SyncPayload): Promise<SyncResponse>;
}

export class ApiClient implements IApiClient {
  private baseUrl: string;
  private authToken: string | null = null;
  private timeoutMs: number;
  private onUnauthorized: (() => void) | null = null;

  constructor(
    baseUrl = resolveDefaultApiUrl(),
    options?: { timeoutMs?: number; onUnauthorized?: () => void }
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.onUnauthorized = options?.onUnauthorized ?? null;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setAuthToken(token: string | null) {
    this.authToken = token;
  }

  setUnauthorizedHandler(handler: (() => void) | null) {
    this.onUnauthorized = handler;
  }

  private getHeaders(includeAuth = true): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (includeAuth && this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }
    return headers;
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit = {},
    options: { handleUnauthorized?: boolean } = {}
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (response.status === 401 && options.handleUnauthorized !== false) {
        this.authToken = null;
        this.onUnauthorized?.();
        throw new ApiUnauthorizedError();
      }

      return response;
    } catch (err) {
      if (err instanceof ApiUnauthorizedError) {
        throw err;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiTimeoutError();
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const url = `${this.baseUrl}/auth/login`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: this.getHeaders(false),
        body: JSON.stringify({ email, password }),
      },
      { handleUnauthorized: false }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || 'Email ou senha incorretos');
    }
    return AuthResponseSchema.parse(data);
  }

  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const url = `${this.baseUrl}/auth/register`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: this.getHeaders(false),
        body: JSON.stringify({ name, email, password }),
      },
      { handleUnauthorized: false }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || 'Erro no cadastro');
    }
    return AuthResponseSchema.parse(data);
  }

  async refreshToken(): Promise<AuthResponse> {
    const url = `${this.baseUrl}/auth/refresh`;
    const res = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: this.getHeaders(true),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || 'Não foi possível renovar a sessão');
    }
    return AuthResponseSchema.parse(data);
  }

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; token?: string }> {
    const url = `${this.baseUrl}/auth/password`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'PATCH',
        headers: this.getHeaders(true),
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      { handleUnauthorized: false }
    );
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      token?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao alterar senha');
    }
    if (data.token) {
      this.authToken = data.token;
    }
    return {
      success: Boolean(data.success),
      message: data.message ?? 'Senha alterada com sucesso.',
      token: data.token,
    };
  }

  async logoutAll(
    keepCurrentSession = true
  ): Promise<{ success: boolean; message: string; token?: string }> {
    const url = `${this.baseUrl}/auth/logout-all`;
    const res = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: this.getHeaders(true),
      body: JSON.stringify({ keepCurrentSession }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      token?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao encerrar sessões');
    }
    if (data.token) {
      this.authToken = data.token;
    }
    return {
      success: Boolean(data.success),
      message: data.message ?? 'Outras sessões encerradas.',
      token: data.token,
    };
  }

  async forgotPassword(
    email: string
  ): Promise<{ success: boolean; message: string; devResetCode?: string }> {
    const url = `${this.baseUrl}/auth/forgot-password`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: this.getHeaders(false),
        body: JSON.stringify({ email }),
      },
      { handleUnauthorized: false }
    );
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      devResetCode?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Não foi possível solicitar o código');
    }
    return {
      success: Boolean(data.success),
      message: data.message ?? 'Verifique seu e-mail para o código temporário.',
      devResetCode: data.devResetCode,
    };
  }

  async resetPassword(
    email: string,
    resetCode: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    const url = `${this.baseUrl}/auth/reset-password`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: this.getHeaders(false),
        body: JSON.stringify({ email, resetCode, newPassword }),
      },
      { handleUnauthorized: false }
    );
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Código inválido ou expirado');
    }
    return {
      success: Boolean(data.success),
      message: data.message ?? 'Senha redefinida com sucesso.',
    };
  }

  async deleteAccount(password: string): Promise<{ deleted: boolean; message: string }> {
    const url = `${this.baseUrl}/auth/me`;
    const res = await this.fetchWithTimeout(
      url,
      {
        method: 'DELETE',
        headers: this.getHeaders(true),
        body: JSON.stringify({ password }),
      },
      { handleUnauthorized: false }
    );
    const data = (await res.json().catch(() => ({}))) as {
      deleted?: boolean;
      message?: string;
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Erro ao excluir conta');
    }
    return { deleted: Boolean(data.deleted), message: data.message ?? 'Conta excluída.' };
  }

  async semanticSearch(query: string, limit = 10): Promise<SemanticSearchResult[]> {
    const url = `${this.baseUrl}/search/semantic?q=${encodeURIComponent(query)}&limit=${limit}`;
    const res = await this.fetchWithTimeout(url, { headers: this.getHeaders() });
    if (!res.ok) {
      throw new Error(`Erro na busca semântica: ${res.status}`);
    }
    const data = await res.json();
    return z.array(SemanticSearchResultSchema).parse(data);
  }

  async askAiAssistant(question: string, contextPassage?: string): Promise<RagChatResponse> {
    const url = `${this.baseUrl}/ai/chat`;
    const res = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ question, contextPassage }),
    });
    if (!res.ok) {
      throw new Error(`Erro no assistente IA: ${res.status}`);
    }
    const data = await res.json();
    return RagChatResponseSchema.parse(data);
  }

  async syncCloudProgress(payload: SyncPayload): Promise<SyncResponse> {
    const validated = SyncPayloadSchema.parse(payload);
    const url = `${this.baseUrl}/sync`;
    const res = await this.fetchWithTimeout(url, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(validated),
    });
    if (!res.ok) {
      const errorBody = await res.json().catch(() => ({}));
      throw new Error(
        (errorBody as { error?: string; message?: string }).message ||
          (errorBody as { error?: string }).error ||
          `Erro na sincronização: ${res.status}`
      );
    }
    const data = await res.json();
    return SyncResponseSchema.parse(data);
  }
}

export const api = new ApiClient();
