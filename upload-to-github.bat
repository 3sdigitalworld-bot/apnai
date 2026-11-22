@echo off
title Push Apna Business AI to GitHub
echo ========================================================
echo   Apna Business AI - GitHub Upload Helper
echo ========================================================
echo.
echo Please create a new empty repository on GitHub first:
echo Example: https://github.com/your-username/apna-business-ai.git
echo.
set /p REPO_URL="Paste your GitHub repository URL here: "

if "%REPO_URL%"=="" (
    echo [ERROR] Repository URL cannot be empty.
    pause
    exit /b
)

echo.
echo [1/3] Adding safe directory and remote origin...
git -c safe.directory=* remote remove origin 2>nul
git -c safe.directory=* remote add origin %REPO_URL%

echo [2/3] Confirming main branch...
git -c safe.directory=* branch -M main

echo [3/3] Pushing code to GitHub...
git -c safe.directory=* push -u origin main

echo.
echo ========================================================
echo   Upload complete! Your code is now live on GitHub.
echo ========================================================
pause
