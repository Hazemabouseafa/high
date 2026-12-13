# High Speed Transportation

Arabic passenger reservations, fleet dispatch and vehicle dashboards.

## Coolify

1. Grant the Coolify GitHub integration access to this private repository. Select main, Dockerfile, repository root and internal port 3080.
2. Preserve the original Host header. PUBLIC_URL optionally restricts requests to one host. Both HTTP and HTTPS work, with separate cookies. Use HTTPS for real credentials and passenger data. Use GET /health on port 3080.
3. Optionally set ADMIN_PASSWORD as a runtime secret with at least 16 characters. If no admin exists and no valid secret is supplied, the server creates a random password. In the Coolify container terminal run `cat /data/initial-admin.txt`. Sign in via HTTPS as `admin` and change the password in settings to remove the file. Existing accounts are preserved across deployments with persistent storage.
4. Mount a persistent named volume at `/data` writable by UID 1000. Use one instance and avoid overlapping writes during deployments. Back up the volume. Health endpoint is `/health`.
5. Add vehicles and routes. Route calculation sends ordered stop coordinates to the public OSRM demo service, which has no uptime guarantee. Map tiles load from OpenStreetMap. Provide dedicated routing and tile services before high-volume use.

The JSON store contains passenger information. Restrict access to backups. Sessions and guest booking links are tied to the running process and expire on restart or after 24 hours.

## Local

Use Node.js 22, run `npm ci` and `npm start`, then open http://localhost:3080. Local first run creates demo trips and private initial credentials in Access.txt. Never commit local state.
