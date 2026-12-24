# Baatein

Baatein is a full-stack chat application built with React, Express, MongoDB, and Socket.IO. It supports direct and group conversations, message search, editing and deletion, typing indicators, and optimistic text-message delivery.

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB, local or hosted

## Local Setup

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` and a private `JWT_SECRET`.
2. Copy `client/.env.example` to `client/.env`.
3. Install and start the backend in one terminal:

   ```sh
   cd server
   npm install
   npm run dev
   ```

4. Install and start the frontend in another terminal:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The frontend uses Vite's default development port. Set `FRONTEND_URL` to that origin and `VITE_BASE_URL` to the backend origin.

## Environment Variables

| Variable        | Location | Purpose                                               |
| --------------- | -------- | ----------------------------------------------------- |
| `MONGODB_URI`   | Server   | MongoDB connection URI                                |
| `JWT_SECRET`    | Server   | Secret used to sign and verify sessions; keep private |
| `PORT`          | Server   | HTTP and Socket.IO port                               |
| `FRONTEND_URL`  | Server   | Allowed frontend origin                               |
| `VITE_BASE_URL` | Client   | Backend origin, without `/api`                        |

## Checks

```sh
cd server && npm test
cd client && npm run lint && npm run build
```

The chat currently supports text messages. File attachments and video calling are not implemented.
