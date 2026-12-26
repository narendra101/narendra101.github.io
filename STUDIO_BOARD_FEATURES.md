# Studio Board

Studio Board is the Drawing Studio's native, editable whiteboard. Its renderer, object model, tools and project format live in `src/components/tools/drawing`. It does not embed or depend on Excalidraw.

## Board tools

| Area | Available features |
| --- | --- |
| Canvas | Pan, zoom, fit, infinite workspace, grid, rulers, light and dark paper, focus mode |
| Drawing | Rectangle, rounded rectangle, diamond, ellipse, freehand paths, line, arrow, text, sticky notes, frames, image insertion and cropping |
| Connectors | Bound endpoints, multi-point editing, straight, elbow and curved routes, arrowheads, reverse direction, continuation and connected-node navigation |
| Editing | Select, multi-select, move, resize, rotate, duplicate, delete, group, lock, hide, arrange, align, distribute, undo and redo |
| Appearance | Stroke and fill colors, stroke width and style, opacity, hachure and crosshatch fills, sketch roughness, typography and text alignment |
| Review | Find by text or name, laser pointer, frame presentation with previous and next controls |
| Reuse | Local shape library, flowchart and chart templates, editable flowchart syntax and CSV bar, line and radar imports |
| Files | Project save and open, local autosave, PNG and SVG export, PDF pages from frames, snapshot links |

Use Ctrl/Cmd+F to find objects. Ctrl/Cmd+arrow creates a connected node and Alt+arrow follows a connection. Select a frame and choose Present to review frames. Escape exits presentation.

Choose **Curved arrow** in the Board toolbar or press **C**, then drag between points. For an existing line or arrow, select it and choose **Make curved** in the Selection panel. Drag its middle handle to adjust the bend.

Choose **Elbow arrow** or press **G** to draw a right-angle connector. It follows bound shapes and routes around nearby objects. Select it and drag a segment handle to reposition a segment. **Reset automatic routing** restores automatic placement.

Flowchart import accepts a subset of Mermaid flowchart syntax, including `flowchart TD`, `LR`, `BT` and `RL`, rectangular, diamond and circular nodes, and common edge styles. Chart import accepts one `label,value` row per line. Imports create ordinary Studio objects.

Snapshot links contain a copy of the board in the URL fragment. They are unencrypted and have a size limit. Large boards can be shared as project files. Local library items and autosaves stay in browser storage.

## Coverage limits

Hosted real-time collaboration, accounts, cloud libraries and server-side AI generation are not implemented. Imported flowcharts support the subset above, and project files use Studio's format. PDF frame exports are rendered pages.

## Verification

Run `npm run lint` and `node --import tsx --test scripts/test-studio-board.ts` for type checking and native board logic tests. Run `npm run build` for the production site.
