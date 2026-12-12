import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { expect, test, vi } from 'vitest';
import { Dialog } from './Dialog';

const aTick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('tells its owner when the browser closes it, as the Escape key does', async () => {
  const onClose = vi.fn();
  render(
    <Dialog title="Hello" onClose={onClose}>
      text
    </Dialog>,
  );

  screen.getByRole<HTMLDialogElement>('dialog', { name: 'Hello' }).close();
  await aTick();

  expect(onClose).toHaveBeenCalledOnce();
});

test('stays open when React mounts it twice during development', async () => {
  const onClose = vi.fn();
  render(
    <StrictMode>
      <Dialog title="Hello" onClose={onClose}>
        text
      </Dialog>
    </StrictMode>,
  );
  await aTick();

  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Hello' })).toBeInTheDocument();
});
