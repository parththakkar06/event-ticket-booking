import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ToastProvider, useToast } from './Toast';

function ShowButton() {
  const showToast = useToast();
  return <button onClick={() => showToast('Saved Monsoon Raga.')}>Show</button>;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => vi.useRealTimers());

// fireEvent, because userEvent waits on the timers this test controls.
function showToast() {
  render(
    <ToastProvider>
      <ShowButton />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
  expect(screen.getByRole('status')).toHaveTextContent('Saved Monsoon Raga.');
}

test('goes away by itself after eight seconds', () => {
  showToast();

  act(() => {
    vi.advanceTimersByTime(7_900);
  });
  expect(screen.getByText('Saved Monsoon Raga.')).toBeInTheDocument();

  act(() => {
    vi.advanceTimersByTime(100);
  });
  expect(screen.queryByText('Saved Monsoon Raga.')).not.toBeInTheDocument();
});

test('can be closed, so it never has to cover a button', () => {
  showToast();

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));

  expect(screen.queryByText('Saved Monsoon Raga.')).not.toBeInTheDocument();
});
