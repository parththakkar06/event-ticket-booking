# ADR-0025: Ticket stock visual direction

- **Status:** Accepted, 12 Dec 2026
- **Covers:** R30, A25

## Context

The spec asks for a visually appealing app, and there are no event images (A25). The look has to come from the product itself.

## Options

1. **Every event and booking is drawn as a printed ticket** (chosen)
2. A neutral card grid with a thin coloured stripe per category (the first sketch in 02 §6)

## Decision

- **Colour:** the chrome is neutral, with ink buttons. The only strong colour is the ticket's date stub, which takes its category's colour. It turns grey when the event is sold out or started, or the booking is cancelled, and always shows the category as text, so colour is never the only signal.
- **Signature:** the perforated tear line between stub and body. A cancelled booking's stub is torn off along it.
- **Type:** Anek Latin (OFL), self-hosted, weights 400 to 600, narrower for titles and dates. It has the rupee sign and tabular figures; Instrument Sans, the first choice, has no rupee sign.
- **Unavailable actions:** a disabled button names the state ("Sold out", "Started"), keeps at least 4.5:1 contrast, and the reason is written above the price, so price and action stay pinned to the bottom of every card in a row.
- **Tokens:** in `frontend/src/index.css` (`@theme`). Tailwind's default colours, type sizes and radii are removed. Spacing stays on the 4 px step.

Light theme only.

## Consequences

- The app looks like a ticket product without images or a component library.
- Text contrast is at least 5:1 on every surface in the palette.
- The font adds about 180 KB on the first visit, then comes from the cache.
- A new category needs a new stub colour.
