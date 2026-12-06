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

After editing workflow rules, keep `.help.md` and the public HTML in sync, then run:

```bash
node scripts/check-admin-help-coverage.mjs
npm run help:guides -- --only facility-rentals --force
npm run test:admin-help
```
