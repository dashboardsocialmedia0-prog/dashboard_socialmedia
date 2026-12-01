# Super Admin Dashboard

Full-stack YouTube & Instagram management dashboard built with React, Vite, Tailwind CSS, Node.js, Express, TypeScript, and Prisma (PostgreSQL / SQLite).

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000`

## Local Development (without Docker, using SQLite)

1. Copy `.env.example` to `server/.env` and set `DATABASE_URL="file:./dev.db"`.
2. In `server/`:
   ```bash
   npm install
   npx prisma db push --schema=prisma/schema.sqlite.prisma
   npx prisma generate --schema=prisma/schema.sqlite.prisma
   npm run prisma:seed
   npm run dev
   ```
3. In `client/`:
   ```bash
   npm install
   npm run dev
   ```

## Default Logins (Seeded)
- **Super Admin**: `admin` / `admin123` (prompts password change on first login)
- **Managers**: `giri`, `akash`, `sadhana` / `pass123`

## OAuth Setup
- **YouTube**: Enable *YouTube Data API v3* & *YouTube Analytics API* in Google Cloud Console. Register redirect URI: `http://localhost:4000/api/accounts/connect/youtube/callback`.
- **Instagram**: Create a Meta App with *Instagram Graph API* (`instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`). Register redirect URI: `http://localhost:4000/api/accounts/connect/instagram/callback`.
