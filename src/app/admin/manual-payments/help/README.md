# Manual Payments — Admin Help source docs

Files in this folder are picked up by `npm run help:guides`:

| File | Role |
|------|------|
| `*.help.md` | Full text fed to Bedrock as trusted workflow guidelines; edits change `sourceHash` and regenerate the Manual Payments Help Chat guide |
| `*.html` | Copy of the public AdminHelpDialog HTML (hashed for staleness; prose for the model comes from `.help.md`) |

Public dialog (served to admins via `?`):  
`/documentation/manual_payments_vs_tickets/MANUAL_PAYMENTS_VS_TICKETS_ADMIN_GUIDELINES.html`

After editing workflow rules, keep `.help.md` and the public HTML in sync, then run:

```bash
npm run help:guides -- --only manual-payments
```
