# TestMu AI HyperExecute REST API

Built only from the official API docs at https://www.testmuai.com/support/api-doc/?key=hyperexecute (one page per endpoint, listed in each "Source:" line). Checked on 2026-12-22: every path below answered `401` to an unauthenticated request (route exists, needs auth), while an unknown path on the same host answered `404`. Response fields come from the docs' examples, not from live calls.

## Basics

| Item | Value |
|---|---|
| Base URL | `https://api.hyperexecute.cloud` (paths carry their own version: `/v1.0/...` or `/v2.0/...`) |
| Auth | `Authorization: Basic base64(username:password)` per the docs; as with other TestMu AI (LambdaTest) REST APIs, use your username and access key (`LT_USERNAME`, `LT_ACCESS_KEY`). Not tested live here (no credentials used) |
| Job ID vs job number | Most job routes take the job ID (UUID, `data.id`). Abort takes the job **number** (`job_number`, e.g. `16311`) |
| Envelope | JSON with `data` and `status` (`"success"`); list routes add `metadata` (`cursor`, `hasmore`) |
| Docs index | https://www.testmuai.com/support/api-doc/?key=hyperexecute |

```bash
curl -s -u "$LT_USERNAME:$LT_ACCESS_KEY" "https://api.hyperexecute.cloud/v2.0/job/$JOB_ID"
```

## Endpoints at a glance

| Method | Path | Purpose |
|---|---|---|
| GET | `/v1.0/jobs` | List jobs of the organization |
| GET | `/v2.0/job/{jobID}` | Job status with its tasks |
| PUT | `/v1.0/job/{number}/abort` | Abort a running job |
| GET | `/v2.0/job/{jobID}/scenarios` | Scenario-level results of a job |
| GET | `/v2.0/job/{jobID}/sessions` | Session-level (per test) results of a job |
| GET | `/v2.0/stage/{taskID}` | Stages (pre, scenario, post) of a task |
| GET | `/v1.0/stage/{stageID}/logs` | Log download link for a stage |
| GET | `/v1.0/stage-tests/{stageID}` | Test IDs run in a stage |
| GET | `/v1.0/categorizederrors` | AI RCA (categorized errors) for a task |
| GET | `/v2.0/job/{jobID}/artefacts` | Metadata of all artifacts of a job |
| GET | `/v2.0/artefacts/{jobID}/download` | Download one artifact of a job |
| GET | `/v2.0/browsers` | Browsers and versions per platform |
| GET | `/v1.0/secrets/list/{username}` | List secret names |
| PUT | `/v1.0/secrets/create` | Create a secret |
| POST | `/v1.0/secrets/delete` | Delete a secret |

Note the spelling `artefacts` in artifact paths.

---

## Jobs

### GET /v1.0/jobs
- **Purpose:** list all jobs of your organization.
- **Query:** `is_cursor_base_pagination` (string, required by the docs; the docs give no example value, unverified), `limit` (integer, number of jobs), `show_test_summary` (boolean).
- **Response:** `data[]` with `id`, `job_number`, `status`, `remark`, `user`, `org_id`, `job_label`, `created_at`, `start_time`, `end_time`, `executionTime`, `execution_time_sec`, `total_tests`, `Tasks`, `taskCount`, `job_summary`, `runson`, `tunnel_name`, `retry_on_failure`, `test_type`, `project_id`, `project_name`, `is_archived`; `metadata.cursor` (number), `metadata.hasmore` (string `"true"`/`"false"`); `status`.
- **Paging:** the response returns `metadata.cursor`; the docs do not list a `cursor` query parameter for this route (unverified how to request the next page).
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/list-all-the-jobs-of-your-organization/

### GET /v2.0/job/{jobID}
- **Purpose:** status of one job and its tasks (progress, timing, errors).
- **Path:** `jobID` (job UUID).
- **Response:** `data.id`, `data.jobNumber`, `data.status`, `data.user`, `data.orgId`, `data.type` (e.g. `autosplit`), `data.createdAt`, `data.startTime`, `data.endTime`, `data.globalTimeout`, `data.testSuiteTimeout`, `data.retryOnFailure`, `data.frameworks[]`, `data.totalTests`, `data.taskCount` (`total`, `completed`, `failed`, `aborted`, `cancelled`, `queued`, `running`, `skipped`, `timeout`, `lambdaError`, `initiated`), `data.jobSummary`, `data.tasks[]` (each: `id`, `status`, `os`, `version`, `groupNumber`, `iteration`, `startTime`, `endTime`, `remark`, `testIDs`, `sessionIDs`); `executionTime`; `metadata.cursor`, `metadata.hasmore`; `status`.
- **Tip:** this is where task IDs come from; there is no separate "list tasks" route.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/check-the-status-of-a-job-and-its-associated-tasks/

### PUT /v1.0/job/{number}/abort
- **Purpose:** abort a running job immediately.
- **Path:** `number` (job **number**, not the UUID).
- **Body:** none.
- **Response:** `{ "status": "success" }`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/abort-an-ongoing-job-execution-immediately/

### GET /v2.0/job/{jobID}/scenarios
- **Purpose:** scenario-level results for a job (a scenario is a group of tests run inside a task).
- **Query:** `limit` (default 10, max 20), `cursor` (an `id`; returns items with id greater than or equal to it), `status` (filter), `search_text` (matches `name`).
- **Response:** `data[]` with `taskID`, `name`, `iteration`, `status`, `group_number`, `duration`; `metadata.cursor` (string), `metadata.hasmore` (boolean); `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/fetch-scenario-details-associated-with-your-job-id/

### GET /v2.0/job/{jobID}/sessions
- **Purpose:** session-level (one per executed test) results for a job.
- **Query:** `limit` (default 10, max 20), `cursor`, `status`, `search_text` (matches `scenario_name`).
- **Response:** `data[]` with `testID`, `taskID`, `name`, `scenario_name`, `status`, `group_number`, `duration`, `smartUI_enabled`; `metadata.cursor`, `metadata.hasmore`; `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/fetch-session-level-details-associated-with-your-job-id/

## Stages and logs

### GET /v2.0/stage/{taskID}
- **Purpose:** every stage executed in a task.
- **Path:** `taskID` (from `data.tasks[].id` of the job status route).
- **Query:** `search_text` (filter on scenario name), `scenario_only` (boolean; `false` returns pre, scenario and post stages).
- **Response:** `data.pre[]`, `data.scenario[]`, `data.post[]`, each stage with `id` (the stage ID), `task`, `type` (e.g. `cache-download`, `scenario`, `postrun`), `status`, `remark`, `name`, `iteration`, `order`, `link` (log file name), `createdAt`, `startedAt`, `updatedAt`; `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/view-all-stages-executed-within-a-specific-task/

### GET /v1.0/stage/{stageID}/logs
- **Purpose:** logs of one stage.
- **Response:** `data` is a time-limited signed URL to the log file (download it with a plain GET).
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/get-logs-for-a-specific-stage-of-a-job/

### GET /v1.0/stage-tests/{stageID}
- **Purpose:** tests run within a stage.
- **Response:** `data[]` of test IDs (strings, e.g. `"D9HTK-NNIT3-STSWP-SNYWK"`); `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/jobs/get-detailed-test-results-within-a-specific-stage/

## RCA

### GET /v1.0/categorizederrors
- **Purpose:** AI root-cause analysis (categorized errors) for a task.
- **Query:** `taskId` (required), `order` (integer, required; docs example `4`), `iteration` (integer, optional). That `order` and `iteration` are the stage's values from `GET /v2.0/stage/{taskID}` is inferred from matching examples (unverified).
- **Response:** `data[]` with `id`, `taskId`, `errorType`, `error`, `rca`, `remediation`, `filename`, `lineNumber`, `lang`, `before`, `after`, `patch_diff`, `stack_trace_blob_path`, `stacktraceFileLink`, `order`, `iteration`, `created_at`, `updated_at`; `metadata.hasmore`, `metadata.next_cursor`; `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/rca/fetch-rca-of-your-task/

## Artifacts

### GET /v2.0/job/{jobID}/artefacts
- **Purpose:** metadata of every artifact a job produced.
- **Response:** `data` (the docs example nests it as an array of arrays) of items with `id`, `name`, `job`, `status`, `size`, `remark`, `link`, `removed`, `createdAt`, `updatedAt`, `expiry`, `removedAt`; `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/artifacts/retrieve-the-metadata-of-all-artifacts-generated-by-a-job/

### GET /v2.0/artefacts/{jobID}/download
- **Purpose:** download an artifact of a job.
- **Query:** `name` (required, the artifact `name` from the metadata route).
- **Response:** `200`; the docs give no body schema (content type unverified).
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/artifacts/download-artifacts-from-a-specific-job/

## Browsers

### GET /v2.0/browsers
- **Purpose:** supported browser names and versions per OS.
- **Query:** `platform` (e.g. `windows 11`, `windows 10`, `macos monterey`, `macos ventura`, `ubuntu 20`), `stable` (boolean, stable versions only).
- **Response:** `platforms.desktop[]` with `platform`, `browsers[]` (`name`, `version`), `resolutions[]`; `message`; `status` (integer, e.g. `200`).
- **Note:** the docs mark auth as required, but an unauthenticated call returned `200` on 2026-12-22.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/browsers/get-a-list-of-all-browsers-supported-in-hyperexecute/

## Secrets

### GET /v1.0/secrets/list/{username}
- **Purpose:** secrets stored for a user (the docs example returns names only).
- **Response:** `data[]` of secret names; `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/secrets/retrieve-all-secrets-stored-in-your-account/

### PUT /v1.0/secrets/create
- **Purpose:** create a secret in the vault; YAML reads it as `${{ .secrets.<secretKey> }}` (see https://www.testmuai.com/support/docs/hyperexecute-how-to-save-and-manage-secrets/).
- **Body (JSON):** `secretKey` (required), `secretValue`, `username`, `orgID`.
- **Response:** `message`, `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/secrets/create-secrets-and-store-sensitive-information-in-the-vault/

### POST /v1.0/secrets/delete
- **Purpose:** delete a secret permanently.
- **Body (JSON):** `secretKey` (required), `username`, `orgID`.
- **Response:** `message`, `status`.
- Source: https://www.testmuai.com/support/api-doc/hyperexecute/secrets/delete-specific-secrets-permanently-from-the-vault/

---

## Not in the public API

These are not documented and return `404` (checked 2026-12-22); do not suggest them:

- Anything under `https://api.lambdatest.com/hyperexecute/api/v1/...` (e.g. `/jobs`, `/jobs/{id}/abort`).
- A "list tasks of a job" route: tasks come inside `GET /v2.0/job/{jobID}` (`data.tasks[]`).
- A "job HTML report" route: reports are artifacts; use the artifact metadata and download routes.

Running jobs is done with the HyperExecute CLI and a YAML file, not a REST call; see the `hyperexecute-skill` for that.
