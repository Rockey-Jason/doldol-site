# DORI PROJECT REGISTRY

This registry is an initial inventory from the connected GitHub account and existing repository documentation. It is not a claim that every listed project has been freshly built, tested, or deployed.

| Repository | Current role / known identity | Initial engineering focus |
|---|---|---|
| `Rockey-Jason/doldol-site` | Main Doldol platform; GitHub Pages; Supabase-backed account/data features | Shared design system, navigation, regression safety, performance, accessibility |
| `Rockey-Jason/doldol-site-admin` | Administration interface | Permission boundaries, editing workflows, data integrity, responsive admin UX |
| `Rockey-Jason/dori-arena` | Browser Canvas game and Cloudflare Worker backend; separate from factory | Combat correctness, input feel, art consistency, real-device validation, server authority |
| `Rockey-Jason/rockey-chess` | Chess-related project | Inspect current architecture and test coverage before changing |
| `Rockey-Jason/rockey-chess-rockeywar` | Chess / Rockeywar-related project | Inspect current architecture and test coverage before changing |
| `Rockey-Jason/rockeywar-card` | Rockeywar card project | Inspect current architecture and test coverage before changing |
| `Rockey-Jason/dori-ai` | Dori AI research/application | Model capability boundaries, evidence-first responses, security, reproducible evaluation |

## Additional project records

- **Doronium Factory:** remembered as a separate 3D factory/survival game project. The canonical repository and current deployment must be identified from the live account before modification; do not assume a repository name.
- **Dori Life:** product area within the Doldol ecosystem unless current source establishes a separate repository.
- **Dori Newspaper:** product area within the Doldol ecosystem and its admin editor.
- **Loki shared calendar:** product area; verify current source and data model before changes.

## Inventory rules

1. Verify repository metadata, default branch, current instructions, and CI before editing.
2. Keep separate repositories separate; do not merge product codebases merely for organizational convenience.
3. Maintain a per-project profile with stack, entry points, test commands, deployment target, protected data contracts, and known limitations.
4. Mark unknown values as **not yet verified**.
5. Reconcile this registry during each project audit.
