# Album artwork findings

## Reproduction
Built app, tracks with embedded PNG cover (`crypt-bells.mp3` fixture), 880x640, 1180x760 and 1600x1000. The cover renders in Morgul Revenant (arched frame, left column), Biomechanical Nightmare (bezel, top left) and Necrotic Laboratory (steel frame, top left). Screenshots in this folder.

## History
- `src/renderer/components/artwork/` has not changed since the Skin Engine (e9b1c3f). No renderer regression.
- Morgul Revenant: `frame-arch` 14 px (#13/#14), then `frame-spire` 24 px with a 4-column grid (#17). Biomechanical Nightmare: artwork slot shrunk by the #17/#19 layouts.
- Folder images (cover.jpg, folder.jpg) were never supported. Only embedded tags were read, and only `picture[0]`, regardless of its type. Files whose first picture is a back cover or invalid, or whose cover lives only next to the file, showed the placeholder in every skin.

## Fix (main process, `src/main/library`)
1. `pickPicture`: prefer a usable "Cover (front)" picture, else the first usable one. Size cap (2 MiB) and PNG/JPEG/WebP magic-byte check are unchanged.
2. `folder-cover.ts`: when no embedded picture is usable, read `cover|folder|front|album` + `.jpg|.jpeg|.png|.webp` from the audio file's own directory (case-insensitive, regular files only, same size and magic-byte gate).

Skin manifests for Morgul Revenant and Biomechanical Nightmare are not edited, so their designs are unchanged. Covers there stay at their accepted sizes.
