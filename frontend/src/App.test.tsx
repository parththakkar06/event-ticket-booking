import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { tokenStorage } from './auth/tokenStorage';
import { renderApp } from './test/renderApp';

describe('without a token', () => {
  test('a protected page redirects to login and remembers where the user was going', () => {
    const { location } = renderApp('/bookings?offset=20');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Log in');
    expect(location()).toBe('/login?next=%2Fbookings%3Foffset%3D20');
  });

  test('the home page redirects to login too', () => {
    const { location } = renderApp('/');

    expect(location()).toBe('/login?next=%2F');
  });
});

describe('with a token', () => {
  test('a protected page is shown', () => {
    tokenStorage.set('a-token');
    renderApp('/bookings');

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My bookings');
  });
});
