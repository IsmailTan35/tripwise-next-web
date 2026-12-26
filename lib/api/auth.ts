/** Auth endpoints: /api/auth/*. For the session state see lib/auth. */

import { api } from "./client";
import type { Dto, Role } from "./types";

/**
 * The schema declares `roles` as a plain `string[]`; the API only produces these
 * three roles, and the UI writes its access rules with them.
 */
export type User = Omit<Dto<"UserDto">, "roles"> & { roles: Role[] };

/**
 * Login, register and refresh response. The access token lasts 15 minutes
 * (`expiresAt`); the refresh token changes on every use (rotation).
 */
export type AuthResponse = Omit<Dto<"AuthResponse">, "user"> & { user: User };

/** The schema declares the request fields as `string | null`; the UI always sends them filled in. */
export type LoginRequest = { [K in keyof Dto<"LoginRequest">]: string };
export type RegisterRequest = { [K in keyof Dto<"RegisterRequest">]: string };

export function login(body: LoginRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/login", body, { auth: false });
}

export function register(body: RegisterRequest): Promise<AuthResponse> {
  return api.post<AuthResponse>("/api/auth/register", body, { auth: false });
}

/**
 * Invalidates the refresh token on the server (204). The endpoint needs no
 * authentication; the token itself is enough, so no 401 refresh is attempted either.
 */
export function logout(refreshToken: string): Promise<void> {
  return api.post<void>("/api/auth/logout", { refreshToken }, { auth: false });
}

export function getMe(signal?: AbortSignal): Promise<User> {
  return api.get<User>("/api/auth/me", { signal });
}
