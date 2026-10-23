import { api, clearAccessToken, getAccessToken, setAccessToken } from '../config/api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  farms: Array<{ id: string; name: string; role: string }>;
}

interface SessionResponse {
  user: AuthUser;
  accessToken: string;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const { data } = await api.post<SessionResponse>('/auth/login', { email, password });
  setAccessToken(data.accessToken);
  return data.user;
}

export async function register(input: {
  email: string;
  password: string;
  name: string;
  farmName?: string;
}): Promise<AuthUser> {
  const { data } = await api.post<SessionResponse>('/auth/register', input);
  setAccessToken(data.accessToken);
  return data.user;
}

export async function tryRefresh(): Promise<AuthUser | null> {
  try {
    const { data } = await api.post<SessionResponse>('/auth/refresh', {});
    setAccessToken(data.accessToken);
    return data.user;
  } catch {
    clearAccessToken();
    return null;
  }
}

export async function me(): Promise<AuthUser> {
  const { data } = await api.get<{ user: AuthUser }>('/auth/me');
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout', {});
  } finally {
    clearAccessToken();
  }
}

export function hasStoredToken(): boolean {
  return Boolean(getAccessToken());
}
