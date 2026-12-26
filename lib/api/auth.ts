/** Kimlik uç noktaları: /api/auth/*. Oturum durumu için bkz. lib/auth. */

import { api } from "./client";
import type { IsoDateTime, Role } from "./types";

export type User = {
  id: string;
  email: string;
  fullName: string;
  roles: Role[];
  /** Yalnızca CompanyAdmin için dolu. */
  companyId: string | null;
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  /** Erişim belirtecinin bitiş zamanı. */
  expiresAt: IsoDateTime;
};

/** Ön taslak: `user` alanı gelmezse oturum sağlayıcısı /api/auth/me ile tamamlar. */
export type AuthResponse = AuthTokens & { user?: User };

export type LoginRequest = { email: string; password: string };
export type RegisterRequest = { fullName: string; email: string; password: string };

export function login(body: LoginRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/login", body, { auth: false });
}

export function register(body: RegisterRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/register", body, { auth: false });
}

/** Sunucudaki yenileme belirtecini geçersiz kılar. */
export function logout(refreshToken: string): Promise<void> {
  return api.post<void>("/api/auth/logout", { refreshToken });
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return api.get<User>("/api/auth/me", { signal });
}
