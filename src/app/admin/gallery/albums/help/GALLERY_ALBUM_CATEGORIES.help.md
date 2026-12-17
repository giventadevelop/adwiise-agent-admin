# Gallery album categories (assigning a category on an album)

Applies to: Create Album and Edit Album on `/admin/gallery/albums`, and category management on `/admin/gallery/categories`.

## What a gallery category is
A **gallery category** is a tenant-scoped label (for example Team Photos, Major Events) stored in `gallery_category` and exposed by `/api/gallery-categories`. Albums optionally point at one category via `galleryCategoryId`. On the public gallery, categories group albums. **Uncategorized** means no category is assigned.

This is **not** Official Document Categories (`/admin/official-document-categories`), which are for documents only.

## Why the Category dropdown can look “stuck”
The Category control on Create/Edit Album is **editable**. When the tenant has **no active gallery categories**, the only option is **Uncategorized**, so the field can look locked. Tenants like `md_strikers_10` often have empty category lists until an admin creates them (seed data may only exist for other tenants).

## How to fix / use categories
1. Select the correct tenant in the admin bar (`?tenant=`).
2. Open **Gallery Categories** (`/admin/gallery/categories?tenant=...`) — from Admin Home, or **Manage categories** on the albums list / Edit Album.
3. Click **Add category**, enter **Display name** (required); **Slug** auto-fills from the name if left blank. Optionally set description, sort order, and Active.
4. Return to **Edit Album** (or Create Album): the Category dropdown lists active categories. Choose one and **Save Changes**.
5. The albums list shows the category name (or **Uncategorized**).

## Empty-state UX on album forms
If there are no categories yet, Create/Edit Album show an amber note and a prominent **Manage categories** link/button so admins can create labels before assigning them. If the album still references an inactive or missing category, that current category remains in the dropdown (marked inactive) so you can keep it or switch to Uncategorized / another active category.

## Notes
- Categories are per tenant: create them under the same tenant as the album.
- Deleting a category unassigns it from albums (backend FK ON DELETE SET NULL).
- No schema change was required for this admin UI; CRUD uses the existing gallery-categories API.
