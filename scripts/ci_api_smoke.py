"""HTTP smoke check for disposable CI databases; no third-party dependencies."""
import json
import os
import secrets
import time
import uuid
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def run():
    if os.environ.get("CI_SMOKE_ALLOW") != "true":
        raise SystemExit("Set CI_SMOKE_ALLOW=true only for a disposable CI database.")
    base = os.environ.get("API_SMOKE_BASE_URL", "http://localhost:8080").rstrip("/")
    token = None

    def call(method, path, body=None, expected=200):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        req = Request(base + path, data=json.dumps(body).encode() if body is not None else None,
                      headers=headers, method=method)
        try:
            with urlopen(req, timeout=10) as response:
                if response.status != expected:
                    raise AssertionError(f"{method} {path}: expected {expected}, got {response.status}")
                payload = response.read()
                return json.loads(payload) if payload else None
        except HTTPError as error:
            # Never print request bodies or tokens.
            raise AssertionError(f"{method} {path}: unexpected HTTP {error.code}") from None

    deadline = time.monotonic() + 90
    while True:
        try:
            if call("GET", "/actuator/health").get("status") == "UP":
                break
        except (URLError, OSError, AssertionError):
            pass
        if time.monotonic() > deadline:
            raise SystemExit("API failed to become healthy; inspect backend-ci.log")
        time.sleep(1)

    email = "ci-" + str(uuid.uuid4()) + "@example.com"
    password = secrets.token_urlsafe(24)
    call("POST", "/api/auth/register",
         {"email": email, "displayName": "CI smoke", "password": password}, 201)
    token = call("POST", "/api/auth/login", {"email": email, "password": password})["accessToken"]
    assert call("GET", "/api/auth/me")["email"] == email
    workspace = call("POST", "/api/workspaces", {"name": "CI workspace"}, 201)["id"]
    root = "/api/workspaces/" + workspace
    project = call("POST", root + "/projects", {"name": "CI project"}, 201)["id"]
    tasks = root + "/projects/" + project + "/tasks"
    ticket = call("POST", tasks, {
        "title": "CI release verification", "description": "Checkout 100% restored",
        "status": "DONE", "priority": "LOW", "ticketType": "CHANGE_REQUEST",
        "deploymentState": "READY_FOR_PRODUCTION"
    }, 201)
    found = call("GET", root + "/tickets?q=checkout%20100%25")
    assert found["totalElements"] == 1 and found["content"][0]["id"] == ticket["id"]
    summary = call("GET", root + "/deployments/summary")
    assert summary["readyForProduction"] == 1
    deployed = call("PATCH", tasks + "/" + ticket["id"] + "/deployment",
                    {"deploymentState": "DEPLOYED"})
    assert deployed["deployedAt"] and deployed["deploymentState"] == "DEPLOYED"
    assert call("GET", root + "/deployments/summary")["deployed"] == 1
    call("DELETE", root + "/projects/" + project, expected=204)
    print("PostgreSQL migration, authentication, search, and deployment-status smoke checks passed.")


if __name__ == "__main__":
    run()
