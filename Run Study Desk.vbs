Option Explicit
Dim shell, fs, root, action, result, startup, desktop, launcher
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
launcher = WScript.ScriptFullName
root = fs.GetParentFolderName(launcher)
shell.CurrentDirectory = root
action = "open"
If WScript.Arguments.Count > 0 Then action = WScript.Arguments(0)
startup = shell.SpecialFolders("Startup") & "\Study Desk Class.lnk"
desktop = shell.SpecialFolders("Desktop") & "\Study Desk Class.lnk"

Sub Shortcut(file, mode)
 Dim link
 Set link = shell.CreateShortcut(file)
 link.TargetPath = fs.BuildPath(fs.GetParentFolderName(WScript.FullName), "wscript.exe")
 link.Arguments = Chr(34) & launcher & Chr(34) & " " & mode
 link.WorkingDirectory = root
 link.IconLocation = root & "\public\study-desk.ico,0"
 link.Save
End Sub

Select Case action
 Case "enable"
  Shortcut startup, "silent"
  Shortcut desktop, "open"
  WScript.Echo "Startup enabled. Open Study Desk Class from your desktop."
  action = "silent"
 Case "disable"
  If fs.FileExists(startup) Then
   If shell.CreateShortcut(startup).Arguments = Chr(34) & launcher & Chr(34) & " silent" Then
    fs.DeleteFile startup
   Else
    WScript.Echo "Shortcut belongs to another installation. It was left alone."
    WScript.Quit 1
   End If
  End If
  WScript.Echo "Startup disabled. Your desktop shortcut still works."
  WScript.Quit 0
 Case "silent", "stop", "open"
 Case Else
  WScript.Quit 1
End Select

On Error Resume Next
result = shell.Run("node scripts\windows.mjs " & action, 0, True)
If Err.Number <> 0 Then result = 1
On Error GoTo 0
If result <> 0 And action <> "silent" Then
 WScript.Echo "Study Desk could not " & action & ". Check .cache\startup.log or run Start Study Desk.cmd for setup."
End If
WScript.Quit result
