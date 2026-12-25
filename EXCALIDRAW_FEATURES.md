# Excalidraw feature coverage

Open **Drawing Studio → Excalidraw** to use the official MIT-licensed
`@excalidraw/excalidraw` 0.18.1 editor. The original Studio Board remains
available separately. Its documents are stored independently and do not
automatically convert into Excalidraw scenes.

## Editor tools

- Infinite canvas, hand/pan, zoom, fit to content, reset zoom, minimap and grid.
- Selection, multi-selection, box selection, tool lock and keyboard shortcuts.
- Rectangle, diamond, ellipse, line, arrow, freehand drawing, text, image,
  frame, web embed, laser pointer and eraser.
- Sticky notes and text inside containers, text wrapping and alignment.
- Multi-point lines and arrows, point editing, bound and labeled arrows,
  elbow arrows, arrowheads and keyboard flowchart creation/navigation.
- Stroke and background colors, fills, stroke width and style, opacity,
  roughness, sharp/rounded edges, font families and sizes.
- Resize, rotate, flip, duplicate, delete, lock, group/ungroup, reorder,
  align, distribute, copy/paste styles and snap to objects.
- Frame organization, text search, command palette, undo/redo, view and zen
  modes, light/dark appearance and localized editor strings.
- Image insertion, paste, drag and drop, image cropping and personal libraries.
- Mermaid-to-editable-diagram conversion and spreadsheet data pasting as charts.

## Files and sharing

- Open and save editable `.excalidraw` scenes with the editor menu.
- Export PNG, SVG and clipboard images through the editor.
- Local scene and personal library autosave use browser IndexedDB. Export a
  scene file for a durable backup. Clearing site data removes local copies.
- **Share snapshot** creates a read-only URL with the scene embedded in its
  fragment. Anyone with the URL can read the snapshot. The link is not
  encrypted, is subject to browser and messaging length limits, and can
  contain embedded images. Large scenes should be shared as files.
- **Present frames** opens a read-only presentation with previous/next
  navigation through frames. Exit presentation to resume editing.
- **Export frames** creates a PDF or PowerPoint presentation. Slides contain
  rendered frame images and are not individually editable PowerPoint shapes.
- The production site offers a scoped Drawing Studio PWA. Visited editor
  assets are cached for offline use. Fonts and tools not yet loaded may
  require a connection on their first use.

## Hosted Excalidraw and Excalidraw+ services

The editor package does not include the hosted service stack. The following
features are not connected in this static deployment.

- Remote real-time collaboration, participant presence, rooms and end-to-end
  encrypted synchronization require a collaboration server and key management.
- Cloud scene storage, collections, account recovery, team workspaces,
  permissions and shared libraries require authentication and a database.
- Hosted AI text-to-diagram and wireframe-to-code require a model service,
  credentials and a server-side integration.
- Comments, voice and screen sharing, SSO, audit logs,
  managed backups, MCP and REST APIs require additional services or tooling.

## References

- [Excalidraw editor and hosted feature overview](https://github.com/excalidraw/excalidraw#features)
- [Excalidraw SDK documentation](https://plus.excalidraw.com/docs/sdk)
- [Excalidraw+ plans and features](https://plus.excalidraw.com/pricing)
