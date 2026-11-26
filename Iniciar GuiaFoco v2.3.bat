@echo off
chcp 65001 >nul
title GuiaFoco v2.3 - NAO FECHE ESTA JANELA
echo ==================================================
echo   GuiaFoco versao 2.3 (logo do sauim + tema verde)
echo   Banco: guiafoco_v23   Endereco: http://localhost:5084
echo ==================================================
echo.
echo Lembre: o Docker Desktop precisa estar aberto (Engine running).
echo.
cd /d "%~dp0GuiaFoco.Api"
if errorlevel 1 (echo ERRO: coloque este arquivo dentro da pasta GuiaFoco, ao lado da pasta GuiaFoco.Api & pause & exit /b)
set "ConnectionStrings__Default=Server=localhost;Port=3307;Database=guiafoco_v23;User=root;Password=root123;CharSet=utf8mb4;"
set "PORT=5084"
start "" cmd /c "timeout /t 40 >nul & start http://localhost:5084/"
dotnet run
echo.
echo A API parou. Leia a mensagem acima.
pause
