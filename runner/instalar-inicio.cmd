@echo off
rem Una sola vez por PC: el runner arranca solo y oculto al iniciar sesion.
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "BPA-Plus runner" /t REG_SZ /d "wscript.exe \"%~dp0oculto.vbs\"" /f
start "" wscript.exe "%~dp0oculto.vbs"
echo Listo: el runner ya esta andando y arranca solo cada vez que inicies sesion.
