# 🐳 Docker Setup Guide

## Quick Start

### Prerequisites
- Docker installed ([Get Docker](https://docs.docker.com/get-docker/))
- Docker Compose installed (included with Docker Desktop)

### Setup Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/BahaRiahi3/AthenaAI.git
   cd AthenaAI
   ```

2. **Create environment file**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and set your values:
   - `DB_PASSWORD` - Database password
   - `SECRET_KEY` - Backend secret key (min 32 characters)
   - `OPENAI_API_KEY` - Your OpenAI API key

3. **Start all services**
   ```bash
   docker-compose up -d
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Docs: http://localhost:8000/docs

That's it! 🎉

## Common Commands

### Start services
```bash
docker-compose up -d
```

### Stop services
```bash
docker-compose down
```

### View logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f db
```

### Rebuild after code changes
```bash
docker-compose up -d --build
```

### Stop and remove everything (including volumes)
```bash
docker-compose down -v
```

## Services

### Frontend (React + Vite)
- **Port**: 3000
- **Container**: athena-frontend
- **Tech**: React, TypeScript, Tailwind CSS, Nginx

### Backend (FastAPI)
- **Port**: 8000
- **Container**: athena-backend
- **Tech**: Python 3.10, FastAPI, PostgreSQL

### Database (PostgreSQL)
- **Port**: 5432
- **Container**: athena-db
- **Tech**: PostgreSQL 15

## Development

### Hot Reload
The backend supports hot reload - changes to Python files will automatically restart the server.

For frontend changes, you'll need to rebuild:
```bash
docker-compose up -d --build frontend
```

### Database Access
```bash
docker exec -it athena-db psql -U athena_user -d athena_db
```

## Troubleshooting

### Port already in use
If ports 3000, 8000, or 5432 are already in use, you can change them in `docker-compose.yml`:
```yaml
ports:
  - "3001:80"  # Change 3000 to 3001
```

### Reset database
```bash
docker-compose down -v
docker-compose up -d
```

### View container status
```bash
docker-compose ps
```

### Access container shell
```bash
# Backend
docker exec -it athena-backend bash

# Frontend
docker exec -it athena-frontend sh

# Database
docker exec -it athena-db bash
```

## Production Deployment

For production, update `.env` with:
- Strong `DB_PASSWORD`
- Secure `SECRET_KEY` (32+ random characters)
- Valid `OPENAI_API_KEY`

Consider using:
- Docker Swarm or Kubernetes for orchestration
- Managed PostgreSQL (AWS RDS, Google Cloud SQL)
- CDN for frontend assets
- SSL/TLS certificates (Let's Encrypt)
