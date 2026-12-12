import { useEffect, useRef, useState } from 'react';
import { useHasNavigated } from './NavigationTracker';

interface PageHeadingProps {
  children: string;
  className?: string;
  /** A change of this focuses the heading again, such as the number of a list's page. */
  focusKey?: string | number;
}

/**
 * The page's title, also in the browser's tab. It takes the focus after moving to the page,
 * so that keyboards and screen readers start from here. Focusing also scrolls to it. The
 * first page the app opens on leaves the focus where the browser put it.
 */
export function PageHeading({ children: title, className = '', focusKey = '' }: PageHeadingProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [cameFromInside] = useState(useHasNavigated());
  const shownKey = useRef(cameFromInside ? null : focusKey);

  useEffect(() => {
    if (shownKey.current !== focusKey) heading.current?.focus();
    shownKey.current = focusKey;
  }, [focusKey]);

  useEffect(() => {
    document.title = `${title} | Event Ticket Booking`;
  }, [title]);

  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className={`text-heading font-semibold wrap-anywhere condensed ${className}`}
    >
      {title}
    </h1>
  );
}
