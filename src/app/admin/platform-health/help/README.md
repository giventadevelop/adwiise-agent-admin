# Platform health — Admin Help source docs

Files in this folder are picked up by `npm run help:guides` for the Platform health page:

| File | Role |
|------|------|
| `*.help.md` | Full text fed to Bedrock as trusted guidelines; edits change `sourceHash` and regenerate the Platform health Help Chat guide |
| `*.html` | Copy of the public operator HTML (hashed for staleness; prose for the model comes from `.help.md`) |

Public operator guide (served for humans):
`/documentation/platform_health/PLATFORM_HEALTH_OPERATOR_GUIDE.html`

Platform health is **not** in `MANUAL_PAGE_GUIDES`. It is generated into
`src/lib/adminHelp/knowledge/generated/pageGuides.generated.json`.

Short retrievable chunks for the same topic live in `src/lib/adminHelp/knowledge/howTos.ts` (`howto:platform-health`) and `src/lib/adminHelp/knowledge/operatorGuides.ts` (`op:platform-health`).

After editing, keep `.help.md` and the public HTML in sync, then run:

```bash
npm run help:guides -- --only platform-health
```
