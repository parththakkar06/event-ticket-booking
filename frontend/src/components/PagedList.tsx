import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { errorMessage } from '../api/errorMessage';
import { buttonStyles } from './buttonStyles';
import { MessagePage } from './MessagePage';
import { Pagination } from './Pagination';

interface PagedListProps<Item> {
  result: UseQueryResult<{ items: Item[]; total: number }>;
  /** What the list holds, as in "1 event" and "2 events". */
  noun: string;
  pageNumber: number;
  perPage: number;
  /** Holds the space while the items load. */
  skeleton: ReactNode;
  /** What to show when there are no items at all. */
  empty: ReactNode;
  children: (items: Item[]) => ReactNode;
}

/** One page of a list: how many there are, the items and the page links, or why not. */
export function PagedList<Item>({ result, noun, ...props }: PagedListProps<Item>) {
  const total = result.data?.total;
  return (
    <>
      {/* Always present, so screen readers announce each change of its text. */}
      <p role="status" className="mt-6 text-secondary">
        {result.isPending && `Loading ${noun}s…`}
        {/* Zero is explained below, so here it's only for screen readers. */}
        {total === 0 && <span className="sr-only">No {noun}s found</span>}
        {!!total && (total === 1 ? `1 ${noun}` : `${total} ${noun}s`)}
      </p>
      <ListBody result={result} noun={noun} {...props} />
    </>
  );
}

function ListBody<Item>({
  result: { data: page, isPending, error, refetch },
  noun,
  pageNumber,
  perPage,
  skeleton,
  empty,
  children,
}: PagedListProps<Item>) {
  const [searchParams] = useSearchParams();

  if (isPending) return skeleton;
  // A failed refresh keeps the items it already has.
  if (!page) {
    return (
      <MessagePage
        heading="h2"
        title={`We couldn’t load the ${noun}s`}
        message={errorMessage(error)}
      >
        <button type="button" className={buttonStyles.primary} onClick={() => void refetch()}>
          Try again
        </button>
      </MessagePage>
    );
  }
  if (page.total === 0) return empty;
  if (page.items.length === 0) {
    const firstPage = new URLSearchParams(searchParams);
    firstPage.delete('page');
    return (
      <MessagePage
        heading="h2"
        title="This page is empty"
        message={`There are fewer ${noun}s than there used to be.`}
      >
        <Link to={{ search: firstPage.toString() }} className={buttonStyles.secondary}>
          Go to the first page
        </Link>
      </MessagePage>
    );
  }
  return (
    <>
      {children(page.items)}
      <Pagination page={pageNumber} pageCount={Math.ceil(page.total / perPage)} />
    </>
  );
}
