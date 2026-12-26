@echo off
REM Local test of TTCF: starts the dev server (Vite) and opens the game.
cd /d "%~dp0"

if not exist node_modules call npm install

REM Port 5173, or the next free one when it is taken (a match saved on one is not on the other).
call npm run dev -- --open /games/ttcf/index.html
pause
