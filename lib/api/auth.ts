/** Kimlik uç noktaları: /api/auth/*. Oturum durumu için bkz. lib/auth. */

import { api } from "./client";
import type { Dto, Role } from "./types";

/**
 * Şema `roles` alanını düz `string[]` bildirir; API yalnızca bu üç rolü
 * üretir (ROADMAP bölüm 5), arayüz de erişim kurallarını onlarla yazar.
 */
export type User = Omit<Dto<"UserDto">, "roles"> & { roles: Role[] };

/**
 * Giriş, kayıt ve yenileme yanıtı. Erişim belirteci 15 dakikalıktır
 * (`expiresAt`); yenileme belirteci her kullanımda değişir (rotation).
 */
export type AuthResponse = Omit<Dto<"AuthResponse">, "user"> & { user: User };

/** Şema istek alanlarını `string | null` bildirir; arayüz hep dolu gönderir. */
export type LoginRequest = { [K in keyof Dto<"LoginRequest">]: string };
export type RegisterRequest = { [K in keyof Dto<"RegisterRequest">]: string };

export function login(body: LoginRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/login", body, { auth: false });
}

export function register(body: RegisterRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/register", body, { auth: false });
}

/**
 * Sunucudaki yenileme belirtecini geçersiz kılar (204). Uç nokta kimlik
 * istemez; belirtecin kendisi yeterlidir, bu yüzden 401 yenilemesi de denenmez.
 */
export function logout(refreshToken: string): Promise<void> {
  return api.post<void>("/api/auth/logout", { refreshToken }, { auth: false });
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return api.get<User>("/api/auth/me", { signal });
}
