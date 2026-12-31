# Baatein

Baatein is a full-stack real-time chat application built with React, Express, MongoDB, Socket.IO, and Zustand.

## Features

- Direct and group conversations
- JWT-based registration and login
- Authenticated Socket.IO connections and room subscriptions
- Real-time message delivery and typing indicators
- Optimistic text messages with retry support
- Message editing and deletion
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

The default backend port is `5000`, and Vite normally serves the frontend on `http://localhost:5173`.

## Environment Variables

| Variable        | Location | Purpose                                             |
| --------------- | -------- | --------------------------------------------------- |
| `MONGODB_URI`   | Server   | MongoDB connection URI                              |
| `JWT_SECRET`    | Server   | Private secret used to sign and verify JWT sessions |
| `PORT`          | Server   | HTTP and Socket.IO server port                      |
| `FRONTEND_URL`  | Server   | Allowed browser frontend origin                     |
| `VITE_BASE_URL` | Client   | Backend origin, without the `/api` suffix           |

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
- `/api/messages/:roomId` - Fetch paginated room messages
- `/api/messages` - Send a text message
- `/api/users` - Search for users

Authenticated REST endpoints require a bearer JWT. Socket.IO connections also require a valid token.

## Current Limitations

The chat currently supports text messages only. File attachments and video calling are not implemented.
