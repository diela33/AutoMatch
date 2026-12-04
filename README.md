# AutoMatch

AutoMatch is a Vue 3 single-page marketplace for browsing and publishing car
and auto-part listings. Users can register, sign in, manage their own listings,
and contact sellers who have chosen to display their contact information.

The frontend is in `client/AutoMatch`. It uses the SoftUni Practice Server in
`server/SoftUni-Practice-Server` for its REST API.

## Features

- Browse Cars and Parts catalogs and open individual listing details.
- Filter Cars by SUV, Sedan, Hatchback, or Coupe, and return to all cars.
- Register, sign in, and sign out.
- Create, edit, and delete your own car and parts listings from **My Listings**.
- Contact a seller from listing details when the seller has enabled public
  contact information.
- Set whether your contact information can be shown to other users.
- Get form validation and feedback, plus loading, error, empty, and not-found
  states in the relevant views.

## Technologies

| Technology | Use |
|---|---|
| Vue 3 | Frontend views and reusable components |
| Vue Router | Page navigation and the authenticated route guard |
| Pinia | Authentication and session state |
| Axios | HTTP requests to the REST API |
| Vite | Frontend development server and production build |
| Node.js | Runs the SoftUni Practice Server backend |

## Routes

| Route | Access | Page |
|---|---|---|
| `/` | Public | Home |
| `/cars` | Public | Cars catalog; publishing requires signing in |
| `/cars/:id` | Public | Car details and, when enabled, seller contact |
| `/parts` | Public | Parts catalog; publishing requires signing in |
| `/parts/:id` | Public | Part details and, when enabled, seller contact |
| `/about` | Public | About |
| `/contacts` | Public | Contacts information |
| `/login` | Public | Sign in |
| `/register` | Public | Create an account |
| `/my-listings` | Authenticated | View and manage your own car and parts listings |

Guests who open `/my-listings` are redirected to Login. The app checks the
session before granting access to the page.

## Project structure

```text
client/AutoMatch/
  public/                       Static frontend assets
  src/
    components/
      common/                   Shared header and footer
      cars/                     Car card and listing form
      parts/                    Part card and listing form
    router/index.js             Routes and authentication guard
    services/                   Axios instance and API service functions
    stores/authStore.js         Pinia authentication and session state
    views/                      Route-level pages
    App.vue                     Shared application shell
    main.js                     Vue, Pinia, and router setup
  .env.example                  Frontend environment-variable template
  package.json                  Frontend scripts and dependencies
  package-lock.json             Locked frontend dependencies
  vite.config.js                Vite configuration

server/SoftUni-Practice-Server/
  src/
    plugins/storage.js          In-memory collection storage
    requestHandler.js           HTTP request handling
    services/                    REST services
  tests/                         Backend tests
  settings.example.json          Local backend settings template and seed data
  index.js                       Backend entry point (port 3030)
  package.json                   Backend scripts and dependencies
  package-lock.json              Locked backend dependencies
```

`client/AutoMatch` is the Vue application. `server/SoftUni-Practice-Server` is
the REST API server and its tests.

## Requirements

- Node.js `^22.18.0` or `>=24.12.0`, as declared by the frontend package.
- npm, which is installed with Node.js.
- Git to clone the repository.

Install dependencies separately in each project folder with `npm ci`.

## Local configuration

Create the backend settings file from the example only if it does not already
exist. The example includes seed cars, an empty Parts collection, and empty
user and session collections.

Run this from the repository root:

```powershell
Set-Location server\SoftUni-Practice-Server
if (-not (Test-Path .\settings.json)) {
    Copy-Item .\settings.example.json .\settings.json
}
```

Create the frontend environment file in the same way. The tracked
`.env.example` contains a blank `VITE_API_URL`; after copying it, set the value
in the local `.env` file to:

```text
VITE_API_URL=http://localhost:3030
```

Run this from the repository root:

```powershell
Set-Location client\AutoMatch
if (-not (Test-Path .\.env)) {
    Copy-Item .\.env.example .\.env
}
```

Both local files, `.env` and `settings.json`, are ignored by Git. The commands
above preserve existing files rather than overwriting them.

## Install and run locally

Open two PowerShell terminals at the repository root. In the first terminal,
prepare and start the backend:

```powershell
Set-Location server\SoftUni-Practice-Server
npm ci
npm run client
npm run build
npm start
```

The backend listens at `http://localhost:3030`.

In the second terminal, install and start the frontend:

```powershell
Set-Location client\AutoMatch
npm ci
npm run dev
```

Open the frontend URL printed by Vite. It is usually
`http://localhost:5173`; if that port is in use, Vite may select `5174` or
another available port.

The frontend reads `VITE_API_URL` from `.env`. Its shared Axios instance uses
that value as the API `baseURL`, so the frontend can send requests to the
backend at `http://localhost:3030`.

## API and authentication

The frontend uses the SoftUni Practice Server Collections API. The main
requests are:

| Purpose | Requests |
|---|---|
| Read catalogs and details | `GET /data/cars`, `GET /data/cars/:id`, `GET /data/parts`, `GET /data/parts/:id` |
| Register and sign in | `POST /users/register`, `POST /users/login` |
| Check or end a session | `GET /users/me`, `GET /users/logout` |
| Create, update, and delete listings | `POST`, `PUT`, and `DELETE` on `/data/cars` and `/data/parts` (with an `:id` for updates and deletes) |
| Load seller contact details | `GET /users/contact/:carId`, `GET /users/contact/parts/:partId` |
| Update contact preferences | `PATCH /users/contact-settings` |

After registration or sign-in, the frontend saves the returned session
information locally. Authenticated requests send the access token in the
`X-Authorization` header. The server checks authorization and listing
ownership for protected operations.

On navigation, the router initializes and checks the session through
`GET /users/me`. If a guest opens `/my-listings`, the router redirects to Login.
Signing out calls `GET /users/logout` and clears the local session.

The listing and account forms use required fields and input constraints, with
additional checks for values such as phone numbers and image URLs. API errors
are surfaced in the interface. Catalogs and detail pages show loading and
error feedback; catalogs and My Listings have empty states, and detail pages
show a not-found state when a listing is unavailable.

## Data storage

The Practice Server loads the configured seed data from `settings.json` into
in-memory collections when it starts. Listing and session changes are not
written back to that file, so they can be lost when the backend restarts. On
restart, the collections are initialized again from the configured seed data.

## Tests and production build

From the repository root, run the backend tests:

```powershell
Set-Location server\SoftUni-Practice-Server
npm test
```

From the repository root, run a non-autofixing ESLint check:

```powershell
Set-Location client\AutoMatch
.\node_modules\.bin\eslint.cmd src
```

The frontend `lint` npm script also runs autofix commands (`--fix`). For the
production build, run the configured build script from the repository root:

```powershell
Set-Location client\AutoMatch
npm run build
```

Vite writes the production files to `client/AutoMatch/dist`.

## License and credits

The backend is the SoftUni Practice Server, distributed under the MIT License.
Its original [`LICENSE`](server/SoftUni-Practice-Server/LICENSE) and project
documentation are retained in the server folder. See the
[upstream repository](https://github.com/softuni-practice-server/softuni-practice-server).
