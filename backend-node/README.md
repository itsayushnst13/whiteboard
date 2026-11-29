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

- MongoDB IDs are ObjectIds, not the old sequential PostgreSQL integers. Existing browser URLs containing old numeric board IDs and tokens from the old backend will not automatically work with this new API.
- Export/backup PostgreSQL data before switching production traffic. This starter does not migrate existing user passwords or boards automatically.
- Liveblocks remains the real-time source for canvas shapes and presence. The Node API stores user accounts, board metadata and collaborator roles; it does not replace Liveblocks.
- Do not remove the old Python backend until the new backend has been tested and the data migration decision has been made.
