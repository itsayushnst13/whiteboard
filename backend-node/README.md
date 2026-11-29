# SyncBoard Node.js API

Simple replacement API built with Node.js, Express, MongoDB/Mongoose and JWT.

## Structure

```text
backend-node/
  src/
    config/       # environment + MongoDB connection
    middleware/   # JWT authentication
    models/       # User and Board schemas
    routes/       # auth, boards, health
    utils/        # response envelope + async handler
    app.js
    server-entry.js
```

## Local setup

```bash
cd backend-node
cp .env.example .env
npm install
npm run dev
```

Set `MONGODB_URI` to a MongoDB Atlas connection string and `JWT_SECRET` to a random secret of at least 32 bytes.

## Routes

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`
- `GET /boards`
- `POST /boards`
- `GET /boards/:boardId`
- `PATCH /boards/:boardId`
- `DELETE /boards/:boardId`
- `POST /boards/:boardId/share`
- `POST /boards/:boardId/collaborators`
- `GET /boards/:boardId/collaborators`
- `DELETE /boards/:boardId/collaborators/:userId`
- `GET /liveness`
- `GET /readiness`

Every API response uses the same `{ success, data, error, meta }` envelope used by the existing frontend.

## Important migration notes

- MongoDB IDs are ObjectIds. The migration script preserves PostgreSQL numeric IDs as `legacy_id`; numeric board URLs and compatible legacy JWT sessions can be resolved during the transition.
- Back up PostgreSQL and rehearse the importer against staging before production cutover. The importer copies existing users, password hashes, boards, and collaborator rows; it does not delete PostgreSQL data.
- Liveblocks remains the real-time source for canvas shapes and presence. The Node API stores user accounts, board metadata and collaborator roles; it does not replace Liveblocks.
- Do not remove the old Python backend until the new backend has been tested and the data migration decision has been made.


## PostgreSQL → MongoDB migration

1. Take a verified PostgreSQL backup before doing anything:
   `pg_dump --format=custom --file=syncboard-before-migration.dump "$LEGACY_DATABASE_URL"`
2. Create an empty MongoDB database and a PostgreSQL read-only user/connection string.
3. Set `LEGACY_DATABASE_URL`, `MONGODB_URI`, and (if required for the old JWTs) `LEGACY_JWT_SECRET` in a private local `.env`. Never commit these values.
4. Install dependencies and run the one-time import:
   ```bash
   npm install
   npm run check
   npm run migrate:postgres
   ```
5. The importer copies users, bcrypt password hashes, boards, collaborator roles, timestamps, and the exact Liveblocks `room_id`. It preserves old numeric IDs in `legacy_id`, so old numeric board URLs and legacy account tokens can be resolved during transition.
6. Compare source and destination counts and test login, board access, sharing, rename, delete, and Liveblocks collaboration before cutover.

The importer is idempotent for the legacy IDs it imports, but run it first against a fresh/staging MongoDB database. It does not delete or modify PostgreSQL rows. Do not run it against production MongoDB until the backup and a staging rehearsal have succeeded.

### Legacy login tokens

Set `LEGACY_JWT_SECRET` to the old FastAPI JWT signing secret only during the transition. The compatibility middleware expects an HS256 JWT with a numeric `sub` claim. Confirm this against the old backend's token implementation before relying on it. New logins receive MongoDB-ID tokens signed with `JWT_SECRET`. Remove the legacy secret after the transition window and users have logged in again.

### IDs and old links

New API responses use MongoDB ObjectId strings. Old numeric board URLs are accepted as aliases through `legacy_id`. New share links use ObjectIds. The board's original Liveblocks `room_id` is retained so the canvas room remains the same.

### Rollback

The Python/PostgreSQL backend remains in `backend/` unchanged. Keep the Render service pointed at the old backend until migration checks pass. To roll back, restore the old Render root directory and its previous environment variables; PostgreSQL remains the source of truth because the import is read-only.
