@echo off
where powershell >nul 2>&1 || (echo PowerShell is required. & exit /b 1)
powershell -NoProfile -Command "Compress-Archive -Path site,Dockerfile,compose.yaml,host.bat,build.bat,README.md -DestinationPath material-seeds-docker.zip -Force"
exit /b %errorlevel%
