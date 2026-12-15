# High Speed Transportation

Arabic passenger reservations, fleet dispatch and vehicle dashboards.

## Coolify

1. Grant the Coolify GitHub integration access to this private repository. Select main, Dockerfile, repository root and internal port 3080.
2. Preserve the original Host header. PUBLIC_URL optionally restricts requests to one host. Both HTTP and HTTPS work, with separate cookies. Use HTTPS for real credentials and passenger data. Use GET /health on port 3080.
3. Fixed default manager login (`admin`) is pre-configured for `/staff` and works immediately on both first boot and existing `/data` volumes (you can also change the password inside admin settings, or rotate via `ADMIN_PASSWORD` >= 16 chars paired with a new `ADMIN_PASSWORD_VERSION`). Existing accounts changed via settings are preserved across deployments with persistent storage.
4. Mount a persistent named volume at `/data` writable by UID 1000. Use one instance and avoid overlapping writes during deployments. Back up the volume. Health endpoint is `/health`.
5. Add vehicles and routes. Route calculation sends ordered stop coordinates to the public OSRM demo service, which has no uptime guarantee. Map tiles load from OpenStreetMap. Provide dedicated routing and tile services before high-volume use.

The JSON store contains passenger information. Restrict access to backups. Sessions and guest booking links are tied to the running process and expire on restart or after 24 hours.

## Local

Use Node.js 22, run `npm ci` and `npm start`, then open http://localhost:3080 (or http://localhost:3080/staff for admin/driver login). Local first run creates demo trips and a demo car credential in Access.txt. Never commit local state.

## Rider accounts and tracking

Under admin settings register the exact Google OAuth callback shown on screen as an authorized redirect URI for a Web application. Enter its client ID and secret in the application on HTTPS or localhost. Google sign-in is mandatory for bookings. Never commit credentials. Keep the data volume private. It stores the OAuth secret, iTrack sharing URLs, passenger details and saved pickup coordinates. Live location updates are held in memory and expire after 90 seconds without a refresh.

Only the administrator can update an iTrack URL and expiry. Confirmed riders can open the external tracking page starting one hour before departure through the scheduled end of their ride. External share links already opened are subject to iTrack's own lifetime and revocation. Stop sharing on iTrack itself if needed.

The fixed route vehicle layout has 14 passenger seats. Each selected seat has its own passenger name and can be reserved again after the preceding rider's drop-off. Old orders that did not specify seats receive sequential seat assignments, using the original contact name. Check existing bookings before dispatch.

Use npm test to run the application checks.
