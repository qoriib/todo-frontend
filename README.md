# Frontend (React + Vite) – FocusFlow

React + TypeScript frontend for FocusFlow. Includes auth flows, task CRUD with uploads, filters/pagination, categories, and public board browsing.

## Stack
- React + Vite (TypeScript)
- React Router
- Custom API helper with token refresh

## Setup
```bash
cd frontend
npm install
cp .env .env.local   # optional override
```

`.env` sample:
```
VITE_API_URL=http://localhost:3000/api
```
Point this to your backend URL.

## Run / Build
```bash
# dev
npm run dev

# build
npm run build
```

## Features
- Auth: login/register, token refresh via interceptor
- Dashboard: create/edit/delete tasks, toggle complete, upload attachments, mark public/private
- Filters: search, priority, status, due date, category, pagination
- Categories: create and assign to tasks
- Public board: browse users and view their public tasks
- Error handling: API errors surfaced as inline banners

## Notes
- Attachments are fetched from backend `/uploads/*`.
- Update `VITE_API_URL` if backend host/port changes.***
