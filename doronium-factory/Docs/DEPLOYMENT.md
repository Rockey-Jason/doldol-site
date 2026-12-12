# Deployment

The game is published under `https://rockey-jason.github.io/doldol-site/doronium-factory/` through the site-level `.github/workflows/deploy-rockey-pages.yml`. That workflow deploys on pushes to `main` and also supports manual dispatch. The game validation workflow runs separately.

A feature branch or pull request is not a deployment. Do not merge or manually dispatch a production Pages deployment without an explicit release decision. Rollback uses the prior known-good site commit; preserve save compatibility across deployments.
