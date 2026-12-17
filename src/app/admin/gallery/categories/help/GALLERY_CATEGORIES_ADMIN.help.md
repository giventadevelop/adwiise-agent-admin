# Gallery Categories admin

Applies to: `/admin/gallery/categories` (Admin Home tile **Gallery Categories**).

## Purpose
Manage tenant-scoped **gallery categories** used by public Gallery Albums. Create, edit, deactivate, or delete category labels so album Create/Edit can offer more than **Uncategorized**.

## How to open
- Admin Home → **Gallery Categories**, or
- Gallery Albums → **Manage categories**, or
- Edit Album → large **Manage categories** button.

Always pick the correct tenant in the admin bar first. Without a tenant, creates may fail or attach to the wrong site.

## Fields
- **Display name** (required)
- **Slug** (lowercase letters, numbers, hyphens; auto from display name if blank)
- **Description** (optional)
- **Sort order** (lower numbers appear first)
- **Active** (inactive categories are hidden from album dropdowns that load active-only lists)

## Workflow
1. Select tenant → open Gallery Categories.
2. **Add category** → fill fields → save.
3. Open Gallery Albums → Edit an album → choose the category → Save.
4. Confirm the albums list shows the category name instead of Uncategorized.

## Relationship to albums
- Album forms load **active** categories for the album’s tenant.
- Admin category list can show **inactive** rows (`includeInactive`).
- Official Document Categories are a different feature; do not confuse the two.

## Empty tenant
New or lightly seeded tenants (for example sports sites without MOSC seed data) often start with **zero** gallery categories. That is expected; create categories here before assigning them on albums.
