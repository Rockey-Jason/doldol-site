# Data and save model

## Local saves
`save-store.js` uses schema version 5 and a versioned JSON envelope with checksum validation, temporary write/read-back, three recovery copies, and future-schema write protection. Game state includes world, inventory, machine, research, quest, and runtime data. See `SAVE_COMPATIBILITY_REPORT.md` for verified migrations.

## Cloud saves
The existing account path uses Supabase table `dori_cloud_storage` with the dedicated key `doronium_factory_infinite_industry_v1`. The repository keeps the established account/key contract. Authentication and cross-device conflict handling require live account-session verification.

## Change policy
Do not rename keys or rewrite user data in place. A future migration must be versioned, preserve old records until a new save is read back successfully, and document recovery/rollback. No database schema change is part of this documentation update.
