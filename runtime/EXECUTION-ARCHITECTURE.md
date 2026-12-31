# ZENX Bot Execution Architecture

## Current state
The Render service is a control-plane prototype. It serves health checks only.
It does not execute uploaded project files, and no Discord token is accepted or stored.

## Required production design
1. Firebase Authentication: every dashboard request must carry a Firebase ID token.
2. Control plane: verify the ID token server-side and verify Firestore project ownership.
3. Job queue: persist start/stop/restart requests with per-user quotas and audit records.
4. Isolated runner: execute each bot in a separate, unprivileged container or microVM with:
   - non-root user
   - read-only base filesystem and bounded writable workspace
   - CPU, memory, process-count and wall-clock limits
   - no Docker socket or host filesystem mounts
   - outbound network policy and per-project isolation
   - strict log and disk quotas
5. Secret manager: inject Discord tokens only at runtime; never store them in source files,
   browser storage, public Firestore documents, or logs.
6. Supervisor: health monitoring, graceful stop, restart policy, and usage accounting.

## Why the runner is separate
A normal Render Web Service is not a safe sandbox for arbitrary customer code.
Do not add a route that calls child_process.exec/spawn on uploaded files in the control-plane
service. A compromised bot could access the service environment or other users' data.

## Current API contract
- GET /health: public liveness check.
- GET /api/status: prototype status endpoint protected by ZENX_RUNTIME_KEY.
- Bot execution endpoints are intentionally not enabled until authenticated isolated
  runner infrastructure and quotas are implemented.

## Deployment limitation
Render Free Web Services may sleep when idle and are not suitable for guaranteed
24/7 Discord Gateway bot uptime.
