# INNOVATHON 2026

Inter-College Hackathon Management Platform organized by Craffix Web Technologies | Host Institution: Sri Ramakrishna Institute of Technology, Coimbatore.

## Architecture & Technology Stack
- **Backend:** Node.js + Express (v4.x) REST API following MVC architecture
- **Database:** MongoDB + Mongoose (Atlas or local replica set)
- **Frontend:** React + Vite + Tailwind CSS
- **Authentication:** JWT + bcrypt, role-based access control (Student, Mentor, Admin)
- **Standard API Contract:** `{ success, message, data }`

## Prerequisites
- Node.js >= 18.0.0
- MongoDB instance (MongoDB Atlas or a local replica set)

> **Important on MongoDB:** Safe multi-document transactions and atomic concurrent operations require a replica set.
> - **Atlas:** Replica set is enabled by default. Set `DB_TARGET=atlas` and provide `MONGO_URI`.
> - **Local:** Run mongod with `--replSet rs0` and initialize once in `mongosh` via `rs.initiate()`. Set `DB_TARGET=local` and `MONGO_LOCAL_URI=mongodb://localhost:27017/innovathon2026?replicaSet=rs0`.

## Quick Start (Phase 1)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB URI and admin credentials
npm install
npm run seed      # Idempotently seeds Admin account and default HackathonSettings
npm run dev       # Starts backend API on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev       # Starts Vite dev server on http://localhost:5173
```

### 3. Verify Health Endpoint
- Backend Health: `GET http://localhost:5000/api/health`
- Frontend Health UI: Open `http://localhost:5173` in your browser.
