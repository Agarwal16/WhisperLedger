# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### Expense Tracker (Mobile App)
- **Path**: `artifacts/expense-tracker/`
- **Type**: Expo (React Native)
- **Preview path**: `/`
- **Storage**: AsyncStorage (local, no backend required)
- **Categories**: Travel, Groceries, Rent, Food Outside, Transfer, Utilities, Shopping, Health, Entertainment, Other
- **Screens**:
  - Today tab — daily expense view with week strip navigator
  - History tab — month-by-month expense history grouped by day
  - Analytics tab — category breakdown bars + 6-month trend chart
- **Add/Edit**: Bottom sheet modal with category picker, amount, note, date
- **Theme**: Indigo/navy primary (#4f46e5), clean light background
