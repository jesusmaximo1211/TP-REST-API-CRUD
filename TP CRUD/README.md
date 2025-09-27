# NodeJS REST API CRUD + PostgreSQL

## Requisitos
- Node 18+
- (Opción A) **Docker** / Docker Desktop
- (Opción B) Postgres instalado y **pgAdmin**

## 1) Opción A — Docker
```bash
docker compose up -d
# Adminer: http://localhost:8080 (System: PostgreSQL, Server: db o localhost, User: appuser, Pass: apppass, DB: appdb)
cp .env.docker-example .env
npm i
npm run dev   # o npm start
```

## 2) Opción B — Postgres local (pgAdmin)
1. Crear DB y tabla:
```sql
CREATE DATABASE appdb;
-- seleccionar appdb y ejecutar:
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
2. Configurar env:
```bash
cp .env.local-example .env
# editar usuario/contraseña en .env
npm i
npm run dev
```

## Endpoints
- GET `/users` — lista (query: `q`, `page`, `limit`)
- GET `/users/:id`
- POST `/users` — `{ "name": "...", "email": "..." }`
- PUT `/users/:id`
- PATCH `/users/:id`
- DELETE `/users/:id`

## Pruebas rápidas
```bash
curl -X POST http://localhost:3000/users -H "Content-Type: application/json" -d '{"name":"Ana","email":"ana@example.com"}'
curl "http://localhost:3000/users?page=1&limit=10&q=ana"
curl http://localhost:3000/users/1
curl -X PUT http://localhost:3000/users/1 -H "Content-Type: application/json" -d '{"name":"Ana María","email":"ana.maria@example.com"}'
curl -X PATCH http://localhost:3000/users/1 -H "Content-Type: application/json" -d '{"name":"Anita"}'
curl -X DELETE http://localhost:3000/users/1 -i
```
