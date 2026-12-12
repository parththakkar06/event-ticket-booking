import { Link, useSearchParams } from 'react-router';
import { buttonStyles } from './buttonStyles';

interface PaginationProps {
  page: number;
  pageCount: number;
}

/** Links to the pages before and after this one. Everything else in the URL is kept. */
export function Pagination({ page, pageCount }: PaginationProps) {
  const [searchParams] = useSearchParams();
  if (pageCount <= 1) return null;

  const linkTo = (target: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(target));
    return { search: params.toString() };
  };
  return (
    <nav aria-label="Pages" className="mt-8 grid grid-cols-3 items-center gap-4">
      {page > 1 && (
        <Link to={linkTo(page - 1)} className={`${buttonStyles.secondary} justify-self-start`}>
          Previous
        </Link>
      )}
      <p className="col-start-2 text-center text-secondary">
        Page {page} of {pageCount}
      </p>
      {page < pageCount && (
        <Link to={linkTo(page + 1)} className={`${buttonStyles.secondary} justify-self-end`}>
          Next
        </Link>
      )}
    </nav>
  );
}
