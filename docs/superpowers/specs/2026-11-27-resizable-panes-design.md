# Resizable editor and preview panes (short design)

## Intent
The Markdown editor and the PDF preview sit side by side in a fixed 1 : 1.15 split.
Users want to give more room to whichever one they are working in.

## Goals
- Drag a divider between the two panes to change their widths.
- Keyboard accessible (arrow keys); double-click resets to the default split.
- Split persists across reloads via the existing `store`.

## Non-goals / anti-goals
- Not free-floating or movable windows.
- No change to the mobile Edit/Preview tab layout (< 860px) or to print output.
- Neither pane may be dragged to nothing (minimum ~280px each).

## Approaches considered
1. **Draggable divider in the CSS grid (chosen):** a middle grid column holds a handle;
   column sizes come from a CSS variable. Small, no dependencies, fits the existing grid.
2. Per-pane CSS `resize: horizontal`: native but ugly, only resizes one pane, and fights the grid.
3. Floating windows: much larger change; out of scope.

## Design
- `src/lib/split.js`: pure helpers (default fraction, clamping, pointer -> fraction), unit tested.
- `src/ui/splitter.js`: wires pointer/keyboard/dblclick/resize events and persistence.
- `index.html`: `<div class="splitter chrome" role="separator">` between the two sections.
- `app.css`: workspace becomes `pane | 16px handle | pane`; hidden under 860px.

## Left to the builder
Exact handle styling and step size for keyboard resizing.
