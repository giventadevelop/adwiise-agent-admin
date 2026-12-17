# Gallery album covers (official vs temporary preview)

Applies to: Gallery Albums list (`/admin/gallery/albums`), Edit Album (`/admin/gallery/albums/{id}/edit`), album media (`/admin/gallery/albums/{id}/media`).

## What the cover is
Each album can store an official **cover image URL** (`coverImageUrl`). That image is what visitors should see on public gallery cards. Admins can set it by:
- Uploading on **Edit Album** (saves to S3 immediately), or
- Choosing **Set cover** / **Set as Cover Image** on a media item on the album media page, or
- Pasting an HTTPS cover URL on Edit Album and clicking **Save Changes**.

## Why covers can look blank on the admin list
Some imported tenants (for example `md_strikers_10`) have `coverImageUrl` values that point at **local relative paths** such as `/images/md_strikers_media/gallery/...`. Those files are often **not present** under this app’s `public/` folder, so Next.js cannot display them and the card looks empty even though a cover field is set in the database.

## Temporary cover recovery (admin list only)
On the Gallery Albums list, when an album has:
- **no** `coverImageUrl`, or
- a **relative** cover path starting with `/` (local file that may 404),

the admin UI loads the album’s media and picks the first usable **absolute HTTPS** image (usually S3) as a **temporary preview**. This does **not** write to the database. An amber **Temporary cover** banner explains that the preview came from album media and that the admin should set a real S3/HTTPS cover on Edit.

If there is no absolute media URL either, the card shows **No cover image yet** and asks the admin to add media, then set a cover.

## What an admin should do
1. Open the album → **View media** and confirm photos exist (prefer S3 uploads).
2. Open **Edit Album** and upload a cover, **or** on the media page use **Set as Cover Image** on an HTTPS image.
3. Prefer HTTPS/S3 URLs over `/images/...` relative paths so covers work in every environment.
4. After a real cover is saved as an absolute URL, the temporary banner goes away.

## Notes
- Temporary covers are **display-only** for the admin grid; they do not change public-site behavior until an official cover is saved.
- YouTube media can contribute a YouTube thumbnail as a temporary preview when no still image URL is available.
- Official Document Categories (`/admin/official-document-categories`) are unrelated to gallery album covers.
