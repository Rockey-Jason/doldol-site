# Security and trust boundaries

Doronium Factory is currently a browser-side single-player game with an optional authenticated cloud-save path. Treat local save data and client-supplied values as user-controlled. Do not put service secrets in browser modules or weaken the existing account/database access policy.

Cloud authentication, row-level access policy, account isolation, and conflict behavior must be checked against the live Supabase configuration before release; repository tests alone do not prove those settings. Keep collected diagnostics minimal and never upload save contents or account identifiers in public issue reports.
