' BPA-Plus: arranca el runner sin ventana y lo vuelve a abrir si se cae.
' Lo lanza Windows al iniciar sesion (ver instalar-inicio.cmd). Registro en %USERPROFILE%\BPA-diapositivas\runner.log
' Una sola copia: si ya hay otro oculto.vbs andando, este se va.
n = 0
For Each p In GetObject("winmgmts:").ExecQuery("SELECT CommandLine FROM Win32_Process WHERE Name='wscript.exe'")
  If InStr(LCase(p.CommandLine), "oculto.vbs") > 0 Then n = n + 1
Next
If n > 1 Then WScript.Quit
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
base = sh.ExpandEnvironmentStrings("%USERPROFILE%") & "\BPA-diapositivas"
If Not fso.FolderExists(base) Then fso.CreateFolder base
Do
  ' Si el puerto está ocupado (runner abierto a mano con iniciar.cmd) sale y reintenta: toma la posta cuando lo cierren.
  sh.Run "cmd /c node """ & dir & "\diapositivas.mjs"" >> """ & base & "\runner.log"" 2>&1", 0, True
  WScript.Sleep 10000
Loop
