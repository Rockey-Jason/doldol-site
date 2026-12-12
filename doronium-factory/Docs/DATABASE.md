# Data and save model

## Local saves
`save-store.js` uses schema version 5 and a versioned JSON envelope with checksum validation, temporary write/read-back, three recovery copies, and future-schema write protection. Three independent user-selected save slots have separate keys and their own recovery copies. Slot 1 retains the established key for backward compatibility. Game state includes world, inventory, machine, research, quest, and runtime data. See `SAVE_COMPATIBILITY_REPORT.md` for the key map and verified migrations.

## Cloud saves
The account path uses Supabase table `dori_cloud_storage`. Slot 1 keeps the dedicated key `doronium_factory_infinite_industry_v1`; slots 2 and 3 use the same key with `_slot_2` and `_slot_3` suffixes. Each row remains scoped to the authenticated `user_id`. Authentication and cross-device conflict handling require live account-session verification.

## Change policy
Do not rename keys or rewrite user data in place. A future migration must be versioned, preserve old records until a new save is read back successfully, and document recovery/rollback. No database schema change is part of this documentation update.
