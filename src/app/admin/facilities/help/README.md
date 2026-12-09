# Facility Rentals — Admin Help source docs

Files in this folder are picked up by `npm run help:guides` (same pattern as Manual Payments):

| File | Role |
|------|------|
| `*.help.md` | Full text fed to Bedrock as trusted workflow guidelines; edits change `sourceHash` and regenerate the Facility Rentals Help Chat guide |
| `*.html` | Copy of the public operator HTML (hashed for staleness; prose for the model comes from `.help.md`) |

Public operator guide (served for humans):  
`/documentation/facilities_management/FACILITIES_OPERATOR_CONSOLE_GUIDE.html`

Facility Rentals is **not** in `MANUAL_PAGE_GUIDES` — it is generated into  
`src/lib/adminHelp/knowledge/generated/pageGuides.generated.json`.

Also: `FACILITY_MANUAL_PAYMENTS_BACKEND.md` (API contract; not `*.help.md`). Inbox guide:
`src/app/admin/facility-manual-payments/help/FACILITY_MANUAL_PAYMENTS_INBOX.help.md`.

After editing workflow rules (including space cover images, hub card containment, or Admin Home tenant scope), keep `.help.md` and the public HTML in sync, then **inject into the Admin Help knowledge pack**:

```bash
# From repo root (adwiise-agent-admin). Needs AWS credentials for Bedrock.
node scripts/check-admin-help-coverage.mjs
npm run help:guides -- --only facility-rentals --force
npm run help:guides -- --only facility-rentals--facility-manual-payments --force
npm run help:guides:check
npm run test:admin-help
```

Do **not** hand-edit `src/lib/adminHelp/knowledge/generated/pageGuides.generated.json`.  
Developer/CSS pattern for card images: `.cursor/rules/facility_space_card_image_containment.mdc` (links to image containment rules).
