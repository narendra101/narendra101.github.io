# Drawing Studio — Goals and Feature Checklist

All-in-one, full-screen drawing editor at `/tools/drawing-studio`.
Browser only. No backend. No new dependencies. Lazy loaded.

Legend: `[x]` done and checked · `[~]` built, not yet verified in a live browser run · `[ ]` not done.

## 1. Foundation and experience

- [x] Full-screen route `/tools/drawing-studio` (no portfolio layout or footer inside the editor)
- [x] Tools list card opens the studio in a new browser tab (back button is not needed)
- [x] Registry entry, lazy chunk, error boundary, page title
- [x] Seven workspaces that share one document: Paint, Photo, Vector, Board, Pixel, Comics, Motion
- [x] Top bar: file actions, undo / redo, zoom control, panels, command palette, help, fullscreen
- [x] Left tool rail with shortcuts and active state
- [x] Contextual tool options bar
- [x] Right inspector with collapsible panels
- [x] Bottom status bar: tool, size, cursor position, zoom, autosave state
- [x] Focus mode (Tab on canvas) and collapsible side panels (Esc exits)
- [x] Command palette (Cmd/Ctrl+K) with search and keyboard navigation
- [x] Shortcut sheet (Ctrl+/) and welcome tip
- [x] Undo / redo with patch history for pixels and JSON history for objects
- [x] Autosave to IndexedDB with restore on reload
- [x] Toasts for actions and errors
- [~] Responsive layout and pointer (mouse, pen, touch) support — mobile controls and touch handling improved; pen and touch still need hardware verification
- [x] Zoom (wheel, buttons, fit, 100%) and pan (Space drag, middle button, hand, wheel)
- [~] Pinch zoom and two-finger pan on touch screens — touch edits now wait for movement or lift, and a second finger cancels an in-progress edit; hardware verification pending
- [x] Rulers, grid overlay, cursor coordinates
- [~] Drag and drop images, paste images from clipboard — implemented; browser permission and device checks remain
- [x] Keyboard shortcuts for tools, edit, file and view

## 2. Paint workspace

- [x] Paint layers: add, duplicate, delete, reorder, rename, show / hide, lock
- [x] Layer opacity, 16 blend modes, merge down, flatten, clear
- [x] Brush engine with pressure size / opacity, stamp spacing, symmetry
- [x] Brush presets: Pen, Pencil, Marker, Ink, Airbrush, Watercolor, Chalk, Calligraphy
- [x] Eraser (destination-out) and Blur brush
- [x] Color tools: foreground / background, swap, hex, native picker, swatches, harmony, recent
- [x] Paint bucket with tolerance and contiguous fill
- [x] Linear and radial gradients (foreground to background)
- [x] Eyedropper (samples visible composite)
- [x] Shape tool: rectangle, rounded rectangle, ellipse, line, arrow, triangle, star
- [x] Text tool with inline editor and auto size
- [x] Raster selection: rectangle and lasso
- [x] Selection actions: copy, cut, paste, clear, fill with foreground, deselect, move pixels (buttons in the options bar + shortcuts)
- [x] Painting clipped to selection
- [x] Symmetry off / X / Y / quad
- [x] Canvas transforms: rotate 90°, flip horizontal, flip vertical, crop, resize
- [x] Rulers, grid, selection ants and handles

## 3. Photo workspace

- [x] Live adjustments: exposure, brightness, contrast, saturation, hue, temperature, tint
- [x] Effects: blur, vignette, grain
- [x] Filter presets: Black and White, Sepia, Vintage, Cool, Warm, Cinematic, Fade, Invert, Vivid, Noir
- [x] Live preview on the canvas without baking
- [x] Apply adjustments to the active layer (undoable)
- [x] Crop tool with rule-of-thirds overlay and apply
- [x] Open image as layer, sample image
- [x] Export JPEG / WebP / PNG with quality control
- [x] Reset adjustments

## 4. Vector workspace

- [x] Select tool: click, Shift multi-select, marquee, move
- [x] Resize with 8 handles and rotate handle
- [x] Bezier pen tool (click corners, drag handles, close on first point, Enter to finish, Esc to cancel)
- [x] Freehand vector path (Board pen, shared path objects)
- [x] Shape tool: rectangle, rounded rectangle, ellipse, line, arrow, triangle, star
- [x] Text objects with inline editing, font size, family, bold, italic, align
- [x] Fill, stroke, stroke width, corner radius, opacity, rotation, dash
- [x] Arrange: bring to front, send to back, forward, backward
- [x] Align to selection / page: left, center, right, top, middle, bottom
- [x] Distribute horizontally / vertically
- [x] Duplicate, delete, nudge with arrow keys
- [x] Flip horizontal / vertical
- [x] Object list in inspector
- [x] SVG export (vector + optional raster)
- [x] Render vector objects on the shared artboard with paint layers

## 5. Whiteboard / diagram workspace

- [x] Dark board theme: dark paper, light grid, light default ink, stroke-first shapes and dark templates; paper color returns when you leave Board
- [x] Excalidraw-style tool rail: Select, Hand, Rectangle, Diamond, Ellipse, Arrow, Line, Draw, Text, Sticky note, Frame and Eraser are direct buttons
- [x] One-shot creation tools: after one shape, line, arrow, note, text, frame or free stroke the tool returns to Select, so a second click does not add another object
- [x] Hover outline with four edge dots; drag a dot to start an arrow bound at that exact edge point, and it follows the shape when moved
- [x] Double-click empty canvas inserts a text box; double-click a shape edits a centered label inside it
- [x] Sticky notes (color choices, editable text, auto height)
- [x] Diagram shapes: rectangle, rounded rectangle, ellipse, diamond, triangle, star
- [x] Connectors / arrows with binding to objects (follow when objects move)
- [x] Freehand pen path
- [x] Frames / sections with labels
- [x] Text tool
- [x] Eraser tool for objects
- [x] Grid and snap to grid
- [x] Templates: Flowchart, Kanban, Mind map
- [x] Presentation / focus mode
- [x] Export PNG / SVG
- [x] Draw lines and arrows with multiple points, angle snapping, and shape binding
- [x] Continue from an endpoint, reverse direction, and edit points or segments
- [x] Straight and elbow routes, independent arrowheads, and editable line labels
- [x] Group and ungroup objects, lock objects, and copy or paste styles
- [x] Alignment guides, optional tool locking, and solid, hatched, or crosshatched fills

## 6. Pixel and animation workspace

- [x] Pixel canvas frames (separate frame stack)
- [x] Pencil, eraser, bucket fill, eyedropper, line, rectangle, ellipse
- [x] Pixel size, mirror X / Y / quad, pixel grid at high zoom
- [x] Palettes: default palette, palette from current frame, click to pick color
- [x] Frame add, duplicate, delete, select
- [x] Onion skin (previous and next frame)
- [x] Play / stop animation with FPS control
- [x] Export animated GIF (built-in encoder, no dependency)
- [x] Export sprite sheet PNG
- [x] Export current frame PNG

## 7. Comics / layout workspace

- [x] Page size presets (portrait comic page, A4, square, landscape)
- [x] Panel layout presets: splash, 2×2, 3 rows, 1 top + 2 bottom, 2 top + 1 bottom
- [x] Panel frames with page gutters
- [x] Speech bubbles with tail, editable text
- [x] Thought bubbles, editable text
- [x] Caption boxes, editable text
- [x] SFX / bold italic text
- [x] Regular shapes and pen for lettering

## 8. Motion workspace

- [x] Animation timeline with tracks for layers and vector objects
- [x] Keyframes: X, Y, scale, rotation, opacity at time t
- [x] Easing: linear, ease in, ease out, ease in-out
- [x] Play / pause, loop, duration, FPS; scrub by clicking the timeline
- [x] Set / update / delete keyframe at playhead
- [x] Live motion preview at the playhead
- [x] Export WebM video with MediaRecorder

## 9. Document, files and export

- [x] New document dialog with presets and transparent background option
- [x] Resize canvas dialog (all layers, frames and objects preserved)
- [x] Crop, rotate, flip document (undoable) from the main menu and the command palette
- [x] Open image as layer (fit to canvas, undoable)
- [x] Save project as JSON file and open project JSON file
- [x] Export dialog: PNG, JPEG, WebP, SVG, project JSON, GIF, sprite sheet, WebM
- [x] Export scale 0.5× / 1× / 2× / 4× and JPEG / WebP quality
- [x] Transparent background option
- [x] Copy image to clipboard

## 10. Efficiency and robustness

- [x] On-demand canvas rendering batched with requestAnimationFrame (works when tab is hidden)
- [x] Coalesced pointer events for strokes
- [x] Brush stamp cache
- [x] Patch-based undo for strokes and shapes (small memory)
- [x] React state kept out of pointer-move hot path
- [x] Debounced IndexedDB autosave
- [x] Lazy loaded editor chunk (no cost for other pages)
- [x] Custom dropdown component (StudioSelect) replaces every native select: dark glass menu, check mark, arrow keys, type-ahead, Escape and click-outside
- [x] All failures caught and shown as toasts (no blank screen)
- [x] Typecheck and production build pass
- [x] Core logic tests for GIF encoder, vector geometry, photo filters and history pass

## 11. Deliberately out of scope

- Real wet-paint physics and fluid simulation
- Full 3D modelling, CAD or sculpting
- Live multi-user collaboration
- Server-side AI generation (the studio is offline-first; the separate AI tool covers AI)
- Vector boolean pathfinder (needs a heavy geometry library; planned later)
- Full SVG import of arbitrary external files

## Verification notes

Headless Chromium test suites against the Vite dev server at `/tools/drawing-studio` ran 157 checks with zero failures and zero console errors. Tests compare exported PNG pixels, SVG structure, GIF frames, WebM bytes and project JSON:
- Paint: brush, eraser, blur, bucket, linear and radial gradients, shapes, text, symmetry, layers (add, hide, opacity, merge, undo), rectangle and lasso selection (fill, clear, cut, copy, paste, move, deselect), hex color input, image open.
- Photo: B&W filter, reset, crop, apply to layer; exports PNG, JPEG, WebP, 2× scale, transparent PNG.
- Vector: shape, ellipse, text, fill/stroke color, dashed, drag, resize, rotate, duplicate, delete, arrange/align, pen path, SVG output.
- Board: dark background, light ink, sticky note + text edit, stroke-first shapes, bound connector following a moved shape, frame, freehand path, object eraser, Flowchart / Kanban / Mind map templates, paper restored on exit, dark session restore.
- Pixel: pencil, eraser, bucket, eyedropper, rectangle, line, ellipse, mirror, pencil size, frames (add, duplicate, select), GIF with 3 frames, sprite sheet, playback, onion skin ghosts, palette from frame.
- Motion: keyframe at 0s, play advances the playhead, second keyframe shifts the rendered layer, loop, duration, easing, WebM export.
- Document and shell: crop, rotate, flip horizontal and vertical with pixel checks, resize dialog, project save and open round trip, Copy PNG, tool/color/size/zoom shortcuts, focus mode, command palette, autosave restore, tools card new-tab link.

Latest round: 45 checks for the new tool rail, one-shot tools and custom dropdowns passed with zero console errors. The rule check confirms the page has no native `<select>` elements.

Hover and double-click round: 15 checks passed with zero console errors. They read the project JSON to prove that a dot-drag arrow is bound to both shapes with the correct normalized edge anchors, and that double-click text and shape labels are saved.

Bugs found by these tests and fixed:
- Rotate and flip canvas had no menu entry. They are now in the main menu and command palette.
- Fill selection had no control. Selection actions are now buttons in the options bar. Zoom 1:1 and resize are reachable too.
- Raster selection stayed active after a new document, crop, rotate or flip. It is cleared now.
- Escape did not deselect an active selection first. It does now.
- Switching to or from Pixel / Motion left the canvas off-center because the timeline changed the viewport. The view now refits on workspace switch.
- Display toggles (onion skin, symmetry guides, grid, rulers, tool overlays) did not redraw the canvas until the next action. They redraw now.

Items marked `[~]` are written and reviewed but not exercised in that run: touch and pen input, pinch zoom, drag-and-drop and clipboard image paste.

### Current review

- Board line editing now includes point handles, endpoint binding, continuation, and direction controls.
- Browser interaction checks covered drawing two shapes, creating a bound multi-point arrow, moving a point, reversing direction, and continuing the arrow.
- Grouping, alignment guides, fill styles, and label controls are available in the inspector. Their full combination across devices remains unverified.

- Added compact workspace navigation and dismissible inspector controls for small screens.
- Added touch gesture cancellation, including rollback of unfinished raster edits.
- Project saves capture a single revision; damaged image data now reports an error before replacing the current document.
- Added video export progress and cancellation, improved export background handling, and added keyboard focus handling for dialogs.
- TypeScript compilation passed. The earlier browser results above predate these changes; real pen and touch hardware and clipboard permissions remain unverified.
