@echo off
REM Local test of TTCF: starts the dev server (Vite) and opens the game.
cd /d "%~dp0"

if not exist node_modules call npm install

REM --strictPort: fail rather than open another port when 5173 is taken.
call npm run dev -- --strictPort --open /games/ttcf/index.html
pause
