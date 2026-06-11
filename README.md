# Expense Tracker Pro

This is a full-stack monorepo utilizing pnpm workspaces. It contains the following main components:
- **API Server**: A Node.js backend using Express and Drizzle ORM.
- **Expense Tracker**: A React Native application built with Expo.
- **Mockup Sandbox**: A Vite application for UI components and mockups.

## Prerequisites

Before you begin, ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- [pnpm](https://pnpm.io/installation) (Install globally via `npm install -g pnpm`)
- A running instance of PostgreSQL (either locally or via a service like Supabase/Neon).

## 1. Installation

Install all dependencies across the workspace from the root directory:

```bash
pnpm install
```

## 2. Database Setup

The API server requires a PostgreSQL database to store its data. It uses Drizzle ORM to manage the schema.

1. Create a PostgreSQL database and get the connection string (e.g., `postgresql://user:password@localhost:5432/expense_tracker`).
2. Set the `DATABASE_URL` environment variable. 
   - **Windows (PowerShell)**: `$env:DATABASE_URL="postgresql://user:password@localhost:5432/expense_tracker"`
   - **Mac/Linux**: `export DATABASE_URL="postgresql://user:password@localhost:5432/expense_tracker"`
3. Apply the database schema by running the drizzle push command:
   ```bash
   pnpm --filter @workspace/db run push
   ```

## 3. Running the Project

You can start each application individually using pnpm filtering from the root directory.

### Start the API Server

Requires the `DATABASE_URL` environment variable to be set.

```bash
pnpm --filter @workspace/api-server run dev
```

### Start the Expense Tracker App

To start the Expo development server:

```bash
pnpm --filter whisperledger run dev
```
*(Alternatively, you can navigate to `artifacts/expense-tracker` and run `npx expo start` for a standard Expo startup without the workspace environment variables).*

To install a standalone Android build that opens without a laptop or Metro connection, use:

```bash
pnpm --filter whisperledger run android
```

If you need the hot-reload development client instead, use:

```bash
pnpm --filter whisperledger run android:dev
```

## Firebase Daily Reminder (Cloud Function)

The app supports server-driven daily expense reminders using Firebase Cloud Functions.

### Firestore data used

- User push token:
  - `users/{uid}.pushToken`
- Reminder settings:
  - `users/{uid}/settings/reminder`
  - Fields: `enabled`, `hour`, `minute`, `timezone`, `lastSentDateKey`
- Notification log:
  - `users/{uid}/notifications/{notificationId}`

### Deploy functions

1. Go to the Expo app folder:
   ```bash
   cd expense-tracker
   ```
2. Install Firebase Functions dependencies:
   ```bash
   cd functions
   pnpm install
   ```
3. Authenticate Firebase CLI and select project:
   ```bash
   firebase login
   firebase use <your-firebase-project-id>
   ```
4. Build and deploy:
   ```bash
   pnpm run build
   pnpm run deploy
   ```

The scheduled function runs every 5 minutes and sends reminder notifications at each user's configured local time.

### Start the Mockup Sandbox

To preview UI components and designs:

```bash
pnpm --filter @workspace/mockup-sandbox run dev
```

## Other Useful Commands

- **Build the workspace**:
  ```bash
  pnpm run build
  ```

- **Run TypeScript type checking**:
  ```bash
  pnpm run typecheck
  ```
