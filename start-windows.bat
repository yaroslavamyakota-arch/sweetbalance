@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === SweetBalance MVP ===
where docker >nul 2>nul || (echo Docker Desktop не найден. Установите и запустите Docker Desktop. & pause & exit /b 1)
where node >nul 2>nul || (echo Node.js не найден. Установите Node.js 20 или новее. & pause & exit /b 1)
if not exist .env copy .env.example .env >nul
echo Запускаем PostgreSQL...
docker compose up -d db
if errorlevel 1 (echo Не удалось запустить PostgreSQL. Проверьте Docker Desktop. & pause & exit /b 1)
if not exist node_modules (
  echo Устанавливаем зависимости. Для этого нужен доступ к npm registry...
  call npm install
  if errorlevel 1 (echo Ошибка установки зависимостей. Проверьте интернет и повторите npm install. & pause & exit /b 1)
)
echo Открываем сайт и API...
call npm run dev
pause
