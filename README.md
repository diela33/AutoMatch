# AutoMatch

AutoMatch is a Vue 3 single-page marketplace for browsing and publishing car and
auto-part listings. The frontend is in `client/AutoMatch`; the REST backend is
the SoftUni Practice Server in `server/SoftUni-Practice-Server`.

## Features

- Public Cars and Parts catalogs, with a details page for each listing.
- Account registration, login, logout, and server-side session validation.
- Authenticated users can create listings. The protected **My Listings** page
  lets a user view, edit, and delete their own Cars and Parts listings.
- Cars and Parts forms provide field validation and request feedback.
- Seller contact information is returned only when the seller has enabled
  public contact display.
- Loading, error, empty, and not-found states are provided for catalog and
  details views.

## Technology

- Vue 3 with Composition API (`<script setup>`)
- Pinia for authentication and session state
- Vue Router for public and protected routes
- Axios for REST API requests
- Vite for frontend development and production builds
- Node.js SoftUni Practice Server

## Routes

| Route | Access | Page |
|---|---|---|
| `/` | Public | Home |
| `/cars` | Public | Cars catalog and authenticated listing form |
| `/cars/:id` | Public | Car details |
| `/parts` | Public | Parts catalog and authenticated listing form |
| `/parts/:id` | Public | Part details |
| `/about` | Public | About |
| `/contacts` | Public | Contacts |
| `/login` | Public | Login |
| `/register` | Public | Registration |
| `/my-listings` | Authenticated | Manage the current user's own listings |

## Requirements

- Node.js `^22.18.0` or `>=24.12.0` (the frontend's declared engine range)
- npm
- Git

Install dependencies separately in the frontend and backend folders using
`npm ci`.

## Local configuration

The frontend reads its API base URL from `VITE_API_URL` in
`client/AutoMatch/.env`. Start from the tracked `client/AutoMatch/.env.example`
and set the local value:

```text
VITE_API_URL=http://localhost:3030
```

The backend reads local configuration from
`server/SoftUni-Practice-Server/settings.json`. Create it from the tracked
`server/SoftUni-Practice-Server/settings.example.json` if it does not already
exist. The example provides the initial seed data and empty user/session
collections.

The local `.env` and `settings.json` files are ignored by Git. Keep local
configuration out of commits; do not overwrite an existing `settings.json`
when setting up the project.

## Start the backend

Open a PowerShell terminal at the repository root:

```powershell
Set-Location server\SoftUni-Practice-Server
npm ci

if (-not (Test-Path .\settings.json)) {
    Copy-Item .\settings.example.json .\settings.json
}

npm run client
npm run build
npm start
```

The backend listens at `http://localhost:3030`. Run the frontend in a separate
terminal.

## Start the frontend

Open another PowerShell terminal at the repository root:

```powershell
Set-Location client\AutoMatch
npm ci

if (-not (Test-Path .\.env)) {
    Copy-Item .\.env.example .\.env
}
```

Set `VITE_API_URL=http://localhost:3030` in `.env`, then start Vite:

```powershell
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). If that
port is occupied, Vite may select another port.

## API integration

The frontend's shared Axios instance uses `VITE_API_URL` as its `baseURL`.
Services call the SoftUni Practice Server Collections API, including
`GET /data/cars` and `GET /data/parts`. Authenticated create, update, and delete
requests send the session token in the `X-Authorization` header.

Authentication uses `POST /users/register`, `POST /users/login`,
`GET /users/logout`, and `GET /users/me`. The router checks the session before
allowing access to `/my-listings`; the backend also enforces authentication and
ownership for protected listing changes.

## Data storage

The Practice Server stores collection data in memory and initializes it from
`settings.json` when it starts. Changes made through listing create, update,
and delete operations are not persisted to disk and can be lost when the
backend restarts. On restart, collections are reinitialized from the configured
seed data.

## Checks

Run backend tests from `server/SoftUni-Practice-Server`:

```powershell
npm test
```

Run frontend checks from `client/AutoMatch`:

```powershell
& .\node_modules\.bin\eslint.cmd src
npm run build
```

## License and credits

The backend is the SoftUni Practice Server, distributed under the MIT License.
Its original [`LICENSE`](server/SoftUni-Practice-Server/LICENSE) and project
documentation are retained in the server folder. See the
[upstream repository](https://github.com/softuni-practice-server/softuni-practice-server).
