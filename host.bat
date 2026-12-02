@echo off
where docker >nul 2>&1 || (echo Docker Desktop is required. & exit /b 1)
if /i "%~1"=="stop" (docker compose down & exit /b)
if /i "%~1"=="status" (docker compose ps & exit /b)
if /i "%~1"=="logs" (docker compose logs --tail 80 & exit /b)
if /i not "%~1"=="start" if not "%~1"=="" (echo Usage: host.bat [start^|stop^|status^|logs] & exit /b 2)
docker compose up -d --build
if errorlevel 1 exit /b 1
echo Open http://127.0.0.1:8080 after the container starts.
