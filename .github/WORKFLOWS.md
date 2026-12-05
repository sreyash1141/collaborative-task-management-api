# Dev, staging, and production releases

These workflows verify the application and publish container images to GitHub
Container Registry (GHCR). They do **not** provision infrastructure, connect to
a production database, or deploy to a server. Hosting is intentionally undecided.

| Workflow | Trigger | Result |
| --- | --- | --- |
| Pull request checks | PR to main, dev, or develop; manual | Backend/frontend/browser checks |
| Dev release | Push to dev/develop; manual on either branch | Verified dev images |
| Staging release | Push to main; manual on main | Verified staging images |
| Production promotion | Manual on main with a full staged commit SHA | Promotes staged image digests without rebuilding |

Create a dev or develop branch when you need one; no branches are created by the
workflows. Stage means the **staging** GitHub Environment. Releases serialize per
environment. Pull-request checks cancel obsolete runs.

## What verification covers

The reusable verify workflow uses Java 21 and Node 22:

- Maven verify, including backend tests.
- An isolated PostgreSQL 16 service, Flyway startup validation, and HTTP smoke
  checks for auth, keyword search, and production-status tracking.
- npm ci, frontend build, unit tests, and Playwright Chromium tests.
- Test output and build artifacts retained for seven days.

The CI smoke check creates fixtures in the ephemeral CI database. Its password
and token are generated in memory; the backend JWT signing key is random per run.
The database service is destroyed with the runner.

## One-time GitHub setup

1. Enable Actions for this repository and allow the pinned official actions used
   by these workflows.
2. Create GitHub Environments named dev, staging, and production under
   Settings → Environments.
3. Configure production required reviewers, prevent self-review if another reviewer
   is available, and restrict it to main. Staging can also require review.
   Configure dev for dev/develop and staging for main.
4. GitHub's automatic GITHUB_TOKEN publishes packages. No personal access token,
   cloud account, Zoom/Teams connection, or persistent application secret is needed.
   If an existing GHCR package rejects publication, grant this repository Actions
   access in that package's settings.
5. Add the Pull request checks jobs to the main branch's required status checks.

Environment declarations reference GitHub's protection rules; YAML alone does
not configure reviewers. Availability depends on repository visibility and plan.
See [GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).
These files do not enable paid hosting; runner, artifact, and package usage remain
subject to your existing GitHub plan and spending settings.

## Image naming

For this repository, images are:

- ghcr.io/sreyash1141/collaborative-task-management-api-backend
- ghcr.io/sreyash1141/collaborative-task-management-api-frontend

Names are generated from the repository owner/name in lowercase, so forks work
with their own registry namespace.

Each successful dev/staging release publishes:
- `<environment>-candidate-<full commit SHA>` while building.
- `<environment>-sha-<full commit SHA>` only after both image builds succeed.
- `dev` or `staging` as a moving convenience tag.

Production promotion requires both staging-sha images. It resolves their digests
before updating production tags, and publishes `production-sha-<SHA>` and
`production`. The workflow summary includes exact image digests. Use digests for
actual server rollouts and rollback records.

Registry tags can be overwritten by a rerun. Do not treat a SHA-shaped tag as an
immutable registry object; the digest is authoritative. Updating two image tags is
not atomic. A failed promotion must be rerun before consuming the release pair.

## Promote production

1. Merge tested changes into main.
2. Wait for Staging release to succeed, including its Publish complete release job.
3. Open Actions → Production promotion → Run workflow on main.
4. Enter that staging release's full lowercase 40-character commit SHA.
5. Review and approve the production environment job if configured.
6. Copy the backend/frontend digest references from the completed run summary.

The selected SHA must belong to main's history. The same verification suite runs
again before promotion. Production never rebuilds the images. You can promote an
older staged SHA to select older images; this is **not** a database rollback and
does not reverse Flyway migrations.

## Connecting hosting later

Add the target-specific rollout after successful publication/promotion, using
the exact image digests. Configure each environment's database URL, database
credentials, stable JWT_SECRET, network/TLS settings, and access credentials only
once a hosting target is chosen. The development docker-compose.yml is not a
production deployment configuration.

## Local validation

Run actionlint from the repository root to validate the GitHub Actions YAML.
Application checks remain `mvn verify` and frontend `npm ci`, `npm run build`,
`npm test`, and `npx playwright test`.

`scripts/ci_api_smoke.py` requires Python 3 and CI_SMOKE_ALLOW=true. Run it only
against a **disposable** database; it leaves the test account/workspace behind.
API_SMOKE_BASE_URL defaults to http://localhost:8080. CI runs its own isolated API.
