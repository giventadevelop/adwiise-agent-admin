# Admin: Gallery album covers and categories

Operator notes for `/admin/gallery/albums` and `/admin/gallery/categories`. These behaviors are also documented in Admin Help stubs so the next `npm run help:guides` regenerates page guides from them.

## Album covers

| Concept | Behavior |
|--------|----------|
| Official cover | `coverImageUrl` on the album — set via Edit Album upload (S3), media **Set as Cover Image**, or an HTTPS URL + Save Changes |
| Blank-looking cover | Relative paths such as `/images/...` often 404 in this app when files are not under `public/` |
| Temporary cover | Albums list only: if cover is empty or a relative `/…` path, admin previews the first absolute HTTPS media URL. Display-only; does not write the DB |
| No cover image yet | No official cover and no usable HTTPS media to preview — add media, then set a cover |

Prefer HTTPS/S3 cover URLs so admin and public sites both show the image.

## Gallery categories

| Concept | Behavior |
|--------|----------|
| Purpose | Tenant-scoped labels (`gallery_category`) albums reference via `galleryCategoryId` |
| Admin UI | `/admin/gallery/categories` — also **Manage categories** from albums list / Edit Album |
| Uncategorized | No category assigned, or tenant has no active categories yet (dropdown can look empty but stays editable) |
| Not the same as | Official Document Categories |

### Typical flow

1. Select tenant in the admin bar.
2. Create categories (Display name required; slug can auto-fill).
3. Edit album → choose category → Save Changes.
4. Confirm the albums list shows the category name.

## Help chat knowledge (regenerate page guides)

Colocated stubs (fed to Bedrock by `help:guides`):

- `src/app/admin/gallery/albums/help/GALLERY_ALBUM_COVERS.help.md`
- `src/app/admin/gallery/albums/help/GALLERY_ALBUM_CATEGORIES.help.md`
- `src/app/admin/gallery/categories/help/GALLERY_CATEGORIES_ADMIN.help.md`

Curated chunks (live without regenerate): `hubGuides`, `howTos`, `routeMap`, `scripts/admin-help-eval.json`.

```bash
npm run help:guides -- --only gallery-albums,gallery-categories --force
```

Requires AWS credentials that can call Bedrock (same as Admin Help chat).
