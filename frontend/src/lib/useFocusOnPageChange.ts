import { useEffect, useRef } from 'react';

/**
 * A ref for a list's heading. The page links are at the bottom, so a new page starts again
 * from the top: focusing the heading also scrolls to it.
 */
export function useFocusOnPageChange(pageNumber: number) {
  const heading = useRef<HTMLHeadingElement>(null);
  const shownPage = useRef(pageNumber);
  useEffect(() => {
    if (shownPage.current !== pageNumber) heading.current?.focus();
    shownPage.current = pageNumber;
  }, [pageNumber]);
  return heading;
}
