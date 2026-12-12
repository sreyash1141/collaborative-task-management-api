<div align="center">
  <h1>Orbit</h1>
  <p><strong>From the first ticket to production.</strong></p>
  <p>Plan projects, coordinate incidents, and track what ships in one team workspace.</p>
  <p>
    <a href="https://github.com/sreyash1141/collaborative-task-management-api/actions/workflows/staging.yml"><img src="https://github.com/sreyash1141/collaborative-task-management-api/actions/workflows/staging.yml/badge.svg?branch=main" alt="Staging release status"></a>
    <a href="https://github.com/sreyash1141/collaborative-task-management-api/actions/workflows/production.yml"><img src="https://github.com/sreyash1141/collaborative-task-management-api/actions/workflows/production.yml/badge.svg?branch=main" alt="Production promotion status"></a>
  </p>
  <p>
    <a href="#try-the-demo">Try the demo</a> ·
    <a href="#run-locally">Run locally</a> ·
    <a href="#api-reference">API reference</a> ·
    <a href="#releases">Releases</a>
  </p>
</div>

![Orbit in dark mode, showing the landing page and the interactive Kanban sandbox](docs/images/orbit-preview.png)

## What you can do with Orbit

| Workflow | What you can do |
| --- | --- |
| **Plan work** | Drag tickets between Kanban columns, switch to a list, and filter by status, ticket type, priority, or assignee. |
| **Find tickets** | Search across workspace projects by keyword. Open the command palette with `Ctrl` / `⌘` + `K`. |
| **Coordinate incidents** | Join a shared Jitsi War Room from an active high-priority ticket. |
| **Track delivery** | See what’s ready for production, what has shipped, and when it was marked deployed. |
| **Manage your team** | Create workspaces and projects, manage membership, and assign tickets with owner, admin, and member permissions. |
| **Make it yours** | Use light, dark, or system appearance. Orbit saves the preference and respects reduced-motion settings. |

## Try the demo

Use **Node.js 22.12+** and **npm**. Run these commands from the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173), then select **Try the board** for a
quick sandbox or **Explore the demo** for the full sample workspace. Both run
without a backend. Demo edits stay in memory.

## Run locally

### Run everything with Docker Compose

Use **Docker with Compose v2**. From the repository root, run this PowerShell block
to generate a JWT signing key and start the stack.

```powershell
$jwtKey = [byte[]]::new(32)
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($jwtKey) } finally { $rng.Dispose() }
$env:JWT_SECRET = [Convert]::ToBase64String($jwtKey)
docker compose --profile app up --build -d
```

| Service | Local address |
| --- | --- |
| Orbit | [localhost:3000](http://localhost:3000) |
| API health | [localhost:8080/actuator/health](http://localhost:8080/actuator/health) |
| PostgreSQL | `localhost:5432` |

Once the API reports `{"status":"UP"}`, open Orbit and select **Create account**.
Flyway applies the database migrations on startup. To keep existing tokens valid
across API restarts, reuse the same signing key. Run `docker compose --profile app down`
to stop the stack. The database retains its data in a named volume.

### Run the API and frontend separately

Use Java 21, Maven, and the Node.js prerequisites above. Run the signing-key lines
from the Compose example, then start PostgreSQL and the API from the repository root.

```bash
docker compose up -d --wait
mvn -f backend/pom.xml spring-boot:run
```

In a second terminal, start the Vite server using the [demo commands](#try-the-demo).
Vite forwards `/api` to port 8080. The Dockerized frontend uses Nginx to proxy
requests to the backend on the same origin.

<details>
<summary>Backend configuration</summary>

The same settings can connect the API to an existing PostgreSQL instance.

| Variable | Local default |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/collab_tasks` |
| `DB_USERNAME` | `collab` |
| `DB_PASSWORD` | `collab` |
| `PORT` | `8080` |
| `JWT_SECRET` | Required; Base64-encoded random key, at least 32 bytes |

The bundled database credentials are for local development. Set environment-specific
credentials for other installations. Orbit keeps access tokens in memory. Signing out
clears the token, and reloading the page requires signing in again.

</details>

## Development and checks

| Location | Purpose |
| --- | --- |
| [`frontend/`](frontend/) | React + Vite workspace, API client, demo, and Playwright tests |
| [`backend/`](backend/) | Java 21, Spring Boot, REST API, PostgreSQL, and Flyway migrations |
| [`postman/`](postman/) | Postman collection and request walkthrough |
| [`.github/workflows/`](.github/workflows/) | Verification and container release workflows |

Run `mvn verify` from the repository root. Run the following frontend checks from `frontend/`.

```bash
npm ci
npm run build
npm test
npx playwright install chromium
npx playwright test
```

Backend integration tests use H2. GitHub Actions also starts PostgreSQL to
validate Flyway migrations and smoke-test the API. Browser tests exercise desktop
and mobile flows and use intercepted API responses for authenticated scenarios.

Planned additions include comments, labels, audit history, WebSocket updates, and OpenAPI documentation.

## Releases

GitHub Actions verifies and publishes frontend and backend images to GitHub
Container Registry. Dev releases run from `dev` or `develop`. Staging runs on
pushes to `main`. Production promotion takes a full staging commit SHA and
promotes its exact image digests. A server rollout requires a hosting target.
See the [workflow guide](.github/WORKFLOWS.md).

## API reference

Import the [Orbit Postman collection](postman/Orbit.postman_collection.json)
and follow the [request walkthrough](postman/README.md).

### Authentication API

| Method | Endpoint | Body / authentication | Result |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | `{"email":"alice@example.com","displayName":"Alice","password":"a-long-password"}` | 201 with user ID, email, and display name |
| POST | `/api/auth/login` | `{"email":"alice@example.com","password":"a-long-password"}` | 200 with accessToken, tokenType, expiresIn |
| GET | `/api/auth/me` | `Authorization: Bearer <accessToken>` | 200 with the authenticated user's profile |

Passwords must contain 12–128 characters and are stored as salted PBKDF2 hashes.
Emails are normalized to lowercase. Duplicate registrations return 409, invalid
requests return 400, and incorrect credentials or invalid tokens return 401.
Access tokens expire after one hour. Only registration, login, and health are public.
There is no refresh-token or logout/revocation endpoint yet.

`mvn verify` runs authentication integration tests using H2 with Hibernate-generated
tables. These tests cover HTTP behavior, password hashing, and token validation;
PostgreSQL migrations still require verification against PostgreSQL.

### Workspace API

All workspace routes require an access token. Create a workspace with
`POST /api/workspaces` and `{"name":"Engineering"}`; its creator becomes the owner.
`GET /api/workspaces` returns only workspaces you belong to.

| Method | Endpoint | Body |
| --- | --- | --- |
| GET | `/api/workspaces/{id}` | — |
| PATCH | `/api/workspaces/{id}` | `{"name":"New name"}` |
| GET | `/api/workspaces/{id}/members` | — |
| POST | `/api/workspaces/{id}/members` | `{"userId":"<registered-user-id>","role":"MEMBER"}` |
| PATCH | `/api/workspaces/{id}/members/{userId}` | `{"role":"ADMIN"}` or `{"role":"MEMBER"}` |
| DELETE | `/api/workspaces/{id}/members/{userId}` | — |

| Action | OWNER | ADMIN | MEMBER |
| --- | --- | --- | --- |
| View workspace and membership | Yes | Yes | Yes |
| Rename workspace | Yes | Yes | No |
| Add/remove regular members | Yes | Yes | No |
| Add/remove admins or change roles | Yes | No | No |
| Leave workspace | No | Yes | Yes |

The owner cannot be removed or demoted, and ownership transfer is not implemented.
Non-members receive 404; members lacking permission receive 403. Duplicate membership
returns 409. Creation returns 201, successful removal returns 204.
Membership changes serialize on the workspace row to keep permission checks and
updates consistent. The migration backfills owner memberships for existing workspaces.
Workspace tests cover role boundaries, self-promotion prevention, owner protection,
validation, and isolation between workspaces using H2.

### Projects and tasks

#### Ticket search, types, and production tracking

Use the workspace search bar (press `/` to focus it) to search across every project in
the selected workspace. Suggestions open the matching ticket directly, including
tickets in other projects. Search is debounced, paginated, case-insensitive, and
matches title, description, type, and complete UUID. Multiple words combine with
AND; each word can match a different field. SQL wildcard characters are treated
literally. Project-board search uses the same keyword matching rules.

`GET /api/workspaces/{workspaceId}/tickets` accepts `q`, `ticketType`,
`deploymentState`, `projectId`, `status`, `page`, and `size`. Search is limited to
members of that workspace. The existing pagination limits apply.

Ticket creation/editing supports `ticketType`: TASK, STORY, JIRA, INCIDENT,
SERVICE_REQUEST, CATALOGUE_TASK, CHANGE_REQUEST, or BUG. JIRA is an Orbit ticket
category, not an external Jira integration. Existing tickets default to TASK;
legacy PUT requests that omit ticketType retain the current type.

The production dashboard appears after selecting a workspace. It includes animated
counts and a donut chart, a ready queue, deployed history with timestamps, and a
not-planned view. Click a count to change the list or select a ticket to edit it.
It refreshes every 20 seconds and after edits, and honors reduced-motion preferences.

Open **Calendar** in the production dashboard to see scheduled windows across all
workspace projects. Select a day to see the tickets, projects, and local times.
Owners and admins can choose **Schedule window** in the ready queue or edit a
window from the calendar. Overlap warnings allow the team to decide whether to
reschedule. Windows that meet at an endpoint are treated as consecutive.

Deployment states are NOT_PLANNED, READY_FOR_PRODUCTION, and DEPLOYED.
Owners/admins manage them; members can view the panel. A ticket must be DONE before
entering the production queue, and must be READY_FOR_PRODUCTION before DEPLOYED.
The server records deployedAt once; repeated DEPLOYED updates preserve it.
Deployed tickets cannot be moved back or reopened. Completed tickets in the ready
queue can return to NOT_PLANNED before reopening. Omitted deploymentState on a
legacy PUT preserves the existing value.

- `GET /api/workspaces/{workspaceId}/deployments/summary`: totalTickets,
  notPlanned, readyForProduction, and deployed counts.
- `PATCH /api/workspaces/{workspaceId}/projects/{projectId}/tasks/{taskId}/deployment`:
  `{"deploymentState":"READY_FOR_PRODUCTION"}` or `{"deploymentState":"DEPLOYED"}`.
- Ticket POST/PUT also accepts deploymentState so edits are atomic.
- `GET /api/workspaces/{workspaceId}/deployments/calendar?from=…&to=…` lists
  scheduled ready tickets intersecting an ISO-8601 time range of up to 45 days.
- `PUT /api/workspaces/{workspaceId}/projects/{projectId}/tasks/{taskId}/deployment/window`
  saves `startAt` and `endAt` as ISO-8601 timestamps. `DELETE` clears the window.
  A window is also cleared when a ticket leaves the ready queue.

This is deployment **status tracking**. No endpoint runs production commands or
deploys code. Migration V6 adds type/deployment fields and consistency constraints.

#### High-priority war rooms

An unresolved HIGH task automatically receives a persisted, opaque Jitsi room ID
when created or escalated. Existing active HIGH tasks are backfilled by migration V5.
Edits never create duplicate rooms; reopening a HIGH task reuses its room.
Task responses include `warRoom` (or null), with `id`, `state`, `joinUrl`, and
`openedAt`. States are ACTIVE, RESOLVED (DONE), or INACTIVE (below HIGH).
Inactive/resolved responses hide the join URL.

`GET /api/workspaces/{workspaceId}/war-rooms` returns active room-bearing tasks
across all projects in that workspace. It requires membership and returns 404 to
non-members. Members see the same URL. Deleting a task/project removes its room
listing. The UI polls every 10 seconds, refreshes after edits, and shows Join war room
in both the workspace panel and saved ticket details.

This uses public `meet.jit.si` links: no paid API, subscription, or billing setup.
The call starts when a host opens the link and signs in to Jitsi, and teammates
join that same link in a new tab. No call is opened or microphone/camera enabled
automatically. Demo mode previews the panel without opening real calls.

See [Jitsi's joining guide](https://jitsi.github.io/handbook/docs/user-guide/user-guide-join-jitsi-meeting/).
Jitsi controls its public service availability and limits. The app does not manage
call attendance or end live calls: the host ends them in Jitsi. Resolving, downgrading,
or deleting a ticket only removes the Join action in Orbit.
Anyone with a previously shared external link may still access it; use Jitsi's
lobby/password controls and keep links within your team. Orbit's membership
permissions protect API access, not the external meeting itself.

All routes below start with `/api/workspaces/{workspaceId}/projects` and require
workspace membership. Owners/admins can create, replace, and delete projects.
All members can view projects and create, replace, or delete tasks.

| Method | Suffix | Action |
| --- | --- | --- |
| POST | (none) | Create project |
| GET | (none) | List projects |
| GET / PUT / DELETE | `/{projectId}` | Read / replace / delete project |
| POST | `/{projectId}/tasks` | Create task |
| GET | `/{projectId}/tasks` | Search and list tasks |
| GET / PUT / DELETE | `/{projectId}/tasks/{taskId}` | Read / replace / delete task |

Project request: `{"name":"API","description":"Backend work"}`.

Task request:

```json
{
  "title": "Implement search",
  "description": "Search task titles",
  "status": "TODO",
  "priority": "MEDIUM",
  "assigneeId": null,
  "dueAt": "2027-01-01T00:00:00Z"
}
```

Task title, status, and priority are required on both POST and PUT.
Statuses are `TODO`, `IN_PROGRESS`, and `DONE`. Completed tasks can reopen subject
to the deployment state rules above. Priorities are `LOW`, `MEDIUM`, and `HIGH`.
PUT replaces editable fields: omitted description, assigneeId, and dueAt become null.
Assignees must be workspace members. Removing a member clears their task assignments.
Deleting a project also deletes its tasks in the same transaction.

List routes accept zero-based `page` (default 0) and `size` (default 20, maximum 100).
Responses contain `content`, `page`, `size`, `totalElements`, and `totalPages`,
ordered by creation time and ID. Task lists additionally accept `status`,
`priority`, `assigneeId`, and `q` (case-insensitive keywords across title, description, and type).
Filters combine with AND. For example:
`/{projectId}/tasks?status=TODO&priority=HIGH&q=search&page=0&size=10`.

Create returns 201, delete returns 204, invalid input returns 400, insufficient
role returns 403, and inaccessible or mismatched workspace/project/task paths
return 404. Tests cover CRUD, permissions, assignments, member removal, filters,
pagination, and isolation using H2. GitHub Actions also verifies migrations against PostgreSQL.
