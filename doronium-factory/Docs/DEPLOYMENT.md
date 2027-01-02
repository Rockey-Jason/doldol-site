# Deployment

The game is published under `https://rockey-jason.github.io/doldol-site/doronium-factory/` through the site-level `.github/workflows/deploy-rockey-pages.yml`. That workflow deploys on pushes to `main` and also supports manual dispatch. The game validation workflow runs separately.

A feature branch or pull request is not a deployment. Do not merge or manually dispatch a production Pages deployment without an explicit release decision. Rollback uses the prior known-good site commit; preserve save compatibility across deployments.


## Automated live deployment verification

After `actions/deploy-pages` reports success, the deployment job checks the published homepage and `/doronium-factory/` route over HTTPS. It verifies the game shell, canvas, main menu, PWA manifest and runtime module are publicly reachable. The smoke runner retries transient Pages propagation failures and fails the deployment workflow if the public routes never become valid.

This is a live HTTP route smoke test, not a replacement for the separate local Playwright/WebGL interaction regression or real-device acceptance.
