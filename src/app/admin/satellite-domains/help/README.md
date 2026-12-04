# Satellite Domains — Admin Help source docs

Files in this folder are picked up by `npm run help:guides` for the Satellite Domains page guide:

| File | Role |
|------|------|
| `*.help.md` | Full text fed to Bedrock as trusted guidelines; edits change `sourceHash` and regenerate the Satellite Domains Help Chat guide |
| `*.html` | Copy of the public HTML guide (hashed for staleness; prose for the model comes from `.help.md`) |

Public guides:
- `/documentation/satellite_domains/SATELLITE_DOMAINS_ADMIN_GUIDELINES.html`
- `/documentation/shared_site_features/SHARED_SITE_FEATURES_DEVELOPER_GUIDE.html` (shared site features package)

Short retrievable chunks for the same topic live in `src/lib/adminHelp/knowledge/operatorGuides.ts` (`op:shared-site-features*`).

After editing, keep `.help.md` and the public HTML in sync, then run:

```bash
npm run help:guides -- --only satellite-domains
```
