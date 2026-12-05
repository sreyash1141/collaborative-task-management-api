# Orbit Postman collection

Import [Orbit.postman_collection.json](Orbit.postman_collection.json) into Postman.

1. Start PostgreSQL and the backend using the root README instructions.
2. Set the collection variable `baseUrl` if the API is not at `http://localhost:8080`.
3. Run folders 01–06 in order, or use Collection Runner.
4. Run folder 07 only when ready to remove the created task, project, and teammate membership.

No environment file is needed. Protected requests inherit the collection's Bearer
authentication. Login saves `accessToken`; creation requests save the relevant IDs.
Each request checks the expected HTTP status.

Folder 06b lists shared Jitsi war rooms. Folder 06c exercises keyword/type search,
production summary counts, and the ready/deployed workflow. Run 06c after completing
the task in folder 06; the owner token is required to change deployment state.
Task examples now include ticketType. These requests only record production
status and never deploy code.

**Register owner (start here)** generates unique owner/teammate emails and resets
captured IDs and token on every run. To reuse accounts, set `ownerEmail`,
`memberEmail`, and `memberId` in collection variables, skip both registration
requests, and start with login. The supplied password is a development example;
change it for other environments. Do not export a populated access token.

Cleanup acts on the current IDs. It permanently deletes the selected task/project.
The workspace and accounts remain because the API has no deletion endpoints for
them. Repeated full runs therefore leave test accounts and workspaces behind.

The collection includes every current controller endpoint plus task filtering,
pagination, role changes, and status updates. PUT examples send complete editable
records; null assignment/due dates clear those values. The backend's `JWT_SECRET`
does not belong in Postman.

This collection is checked against the source and validated as JSON, but has not
been executed against a live PostgreSQL-backed instance.
