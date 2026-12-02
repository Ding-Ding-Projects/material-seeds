@echo off
where docker >nul 2>&1 || (echo Docker Desktop is required. Install from https://www.docker.com/products/docker-desktop/ & exit /b 1)
docker compose build
exit /b %errorlevel%
