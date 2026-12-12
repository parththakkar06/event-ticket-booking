import { http, HttpResponse } from 'msw';
import type { TokenResponse, User } from '../api/types';
import { tokenStorage } from '../auth/tokenStorage';
import { server } from './server';

export const asha: User = {
  id: '6759a0aac2a4b81e2f3d4a01',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'user',
};

export const admin: User = {
  id: '6759a0aac2a4b81e2f3d4a02',
  name: 'Meera Iyer',
  email: 'meera@example.com',
  role: 'admin',
};

/** What register and login answer for `user`. */
export function tokenResponse(user: User): TokenResponse {
  return {
    access_token: `token-of-${user.name}`,
    token_type: 'bearer',
    expires_in: 3600,
    user,
  };
}

/** Starts the test logged in as `user`. */
export function logInAs(user: User) {
  tokenStorage.set(`token-of-${user.name}`);
  server.use(http.get('http://api.test/api/auth/me', () => HttpResponse.json(user)));
}
