import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from './client';
import type { LoginRequest, RegisterRequest, TokenResponse, User } from './types';

/** The logged-in user, with the role the server has for them right now (R45). */
export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: () => apiRequest<User>('/api/auth/me') });
}

export function useLogin() {
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      apiRequest<TokenResponse>('/api/auth/login', { method: 'POST', body }),
  });
}

/** Registering also logs in: the answer carries a token (A5). */
export function useRegister() {
  return useMutation({
    mutationFn: (body: RegisterRequest) =>
      apiRequest<TokenResponse>('/api/auth/register', { method: 'POST', body }),
  });
}
