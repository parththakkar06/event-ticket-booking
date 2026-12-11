# Diagrams

Uncompressed draw.io files: open them in draw.io (desktop or diagrams.net) or the
VS Code "Draw.io Integration" extension.

| File | Embedded in |
|---|---|
| [01-system-context.drawio](01-system-context.drawio) | [02-architecture.md §1](../02-architecture.md#1-system-context-and-containers) |
| [02-backend-layers.drawio](02-backend-layers.drawio) | [02-architecture.md §2](../02-architecture.md#2-backend-layers) |
| [03-data-model.drawio](03-data-model.drawio) | [03-data-model.md](../03-data-model.md) |
| [04-seq-auth.drawio](04-seq-auth.drawio) | [04-api-contract.md §4](../04-api-contract.md#4-auth) |
| [05-seq-book.drawio](05-seq-book.drawio) | [05-concurrency.md §3](../05-concurrency.md#3-booking) |
| [06-seq-cancel.drawio](06-seq-cancel.drawio) | [05-concurrency.md §4](../05-concurrency.md#4-cancelling) |
| [07-deployment.drawio](07-deployment.drawio) | [08-deployment.md](../08-deployment.md) |

Colour key: blue = frontend, green = backend, yellow = data, grey = external or
infrastructure, red = failure path, dashed arrow = return, deploy or "implements".

## Exporting the PNGs

The markdown files embed `png/<name>.png`. To (re)generate them with the draw.io desktop CLI:

```bash
brew install --cask drawio
```

```bash
cd docs/design/diagrams && for f in *.drawio; do /Applications/draw.io.app/Contents/MacOS/draw.io --export --format png --scale 2 --border 20 --output "png/${f%.drawio}.png" "$f"; done
```

Re-export whenever a `.drawio` file changes, so the PNGs never disagree with their source.
