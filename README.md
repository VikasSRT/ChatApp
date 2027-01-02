# Baatein

Baatein is a full-stack real-time chat application built with React, Express, MongoDB, Socket.IO, and Zustand.

## Features

- Direct and group conversations
- JWT-based registration and login
- Authenticated Socket.IO connections and room subscriptions
- Real-time message delivery and typing indicators
- Optimistic text messages with retry support
- Message editing and deletion
- Copying messages and read receipts
- In-chat message search
- Online and offline presence indicators
- Paginated message history with 50-message pages
- 5,000-character message limits
- Group creation and group-name editing
- Authentication rate limiting and server-side input validation

## Tech Stack

### Client

- React 19
- Vite
- Tailwind CSS
- Zustand
- Axios
- Socket.IO Client
- React Router
- Radix UI and Lucide icons

### Server

- Node.js
- Express 5
- MongoDB and Mongoose
- Socket.IO
- JSON Web Tokens
- bcryptjs
- express-rate-limit

## Requirements

- Node.js 20.19+ or 22.12+
- MongoDB, local or hosted

## Local Setup

1. Copy the environment examples:

   ```sh
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

2. Update `MONGODB_URI` and `JWT_SECRET` in `server/.env`. Use a strong, private JWT secret.

3. Install and start the backend:

   ```sh
   cd server
   npm install
   npm run dev
   ```

4. Install and start the frontend in a separate terminal:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The configured backend port is `3000`, and Vite serves the frontend on `http://127.0.0.1:4000` in this workspace. Override `PORT` or `FRONTEND_URL` for another environment.

## Environment Variables

| Variable         | Location | Purpose                                             |
| ---------------- | -------- | --------------------------------------------------- |
| `MONGODB_URI`    | Server   | MongoDB connection URI                              |
| `JWT_SECRET`     | Server   | Private secret used to sign and verify JWT sessions |
| `JWT_EXPIRES_IN` | Server   | Optional JWT lifetime, default `7d`                 |
| `PORT`           | Server   | HTTP and Socket.IO server port                      |
| `FRONTEND_URL`   | Server   | Allowed browser frontend origin                     |
| `VITE_BASE_URL`  | Client   | Backend origin, without the `/api` suffix           |

## Available Scripts

### Server

```sh
cd server
npm run dev
npm start
npm test
```

### Client

```sh
cd client
npm run dev
npm run lint
npm run build
npm run preview
```

## Validation and Checks

Server tests cover room membership, group-name validation, registration validation, search normalization, message limits, and pagination inputs.

Run all available checks with:

```sh
cd server && npm test
cd ../client && npm run lint && npm run build
```

## API Overview

- `/api/auth/register` - Create an account
- `/api/auth/login` - Authenticate a user
- `/api/chats` - List and manage conversations
- `/api/rooms/direct` - Create or fetch a direct conversation
- `/api/rooms/group` - Create a group conversation
- `/api/messages/:roomId` - Fetch paginated room messages; supports `limit`, `before`, and `beforeId` query parameters
- `/api/messages` - Send a text message
- `/api/users` - Search for users

Authenticated REST endpoints require a bearer JWT. Socket.IO connections also require a valid token.

## Implementation Notes

- The React client uses lazy-loaded routes, Zustand for chat/UI state, and Socket.IO for presence and live message updates.
- REST requests are used for initial history and mutations; socket events reconcile already-confirmed messages and chat previews.
- Messages are paginated in 50-item pages. Opening a chat loads the newest page and scrolls directly to the bottom; scrolling near the top loads older pages through a compound `before`/`beforeId` cursor and preserves the timeline position.
- Incoming messages are marked read while their conversation is open in a visible tab; per-message reader timestamps are persisted and broadcast to room members.
- Pagination returns an object cursor containing the oldest page message's `before` timestamp and `beforeId` ID; the server fetches `limit + 1` records to accurately calculate `hasMore`.
- MongoDB indexes support room membership, chat ordering, compound cursor pagination, and duplicate timestamp safety.
- The chat shell uses dynamic viewport units and an independently scrolling conversation list, message timeline, and composer.
- Shared UI behavior is kept in named handlers and small hooks/stores. Components stay explicit and readable instead of introducing abstractions for one-off interactions.
- Mobile layout includes a collapsed conversation sidebar, a backdrop, touch-visible row actions, constrained message bubbles, and responsive dialogs.
- Message and document overflow is constrained, and long or unbroken message text wraps inside bubbles instead of creating horizontal page scrolling.
- Shared avatar fallbacks use the cobalt-blue theme across conversations, search, headers, and member lists.
- Delete confirmations and message/conversation actions use consistent destructive, edit, and confirmation styling.

## Development and Optimization Checks

Before delivery, run the client build and lint checks, plus the server test suite:

```sh
cd client && npm run build && npm run lint
cd ../server && npm test
```

For browser validation, check at least:

- 320 px mobile width: sidebar opens/closes, composer stays usable, and dialogs remain inside the viewport.
- 768 px tablet width: desktop sidebar activates and chat content has enough width.
- 1280 px and wider desktop widths: conversation timestamps/actions align and message history scrolls independently.

Production optimization guidance:

- Set `NODE_ENV=production`, `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `JWT_EXPIRES_IN` for the deployed environment. Use a strong randomly generated `JWT_SECRET` and never commit `.env` or database credentials.
- Serve the Vite build through a static host or reverse proxy with compression and long-lived cache headers for hashed assets.
- Use MongoDB indexes in production and monitor message pagination plus room lookup latency.
- Keep Socket.IO and REST on the same authenticated origin/configuration to avoid unnecessary CORS and reconnect work.

## Current Limitations

The chat currently supports text messages only. File attachments and video calling are not implemented.
