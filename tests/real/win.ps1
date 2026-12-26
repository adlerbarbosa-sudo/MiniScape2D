Add-Type -AssemblyName System.Windows.Forms,System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class K{[DllImport("user32.dll")]public static extern void keybd_event(byte v,byte s,uint f,UIntPtr e);[DllImport("user32.dll")]public static extern uint MapVirtualKey(uint c,uint t);
[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")]public static extern void mouse_event(uint f,uint x,uint y,uint d,UIntPtr e);
[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);[DllImport("user32.dll")]public static extern bool MoveWindow(IntPtr h,int x,int y,int w,int t,bool r);[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int c);}
"@
$m=@{ctrl=0x11;esc=0x1B;alt=0x12;tab=0x09;f1=0x70;f3=0x72;f5=0x74;f6=0x75;f7=0x76;f11=0x7A}
function vk($k){if($m.ContainsKey($k)){return $m[$k]}return [int][char]($k.ToUpper())}
while($null -ne ($l=[Console]::In.ReadLine())){$a=$l.Split(' ')
 switch($a[0]){
  'down'{$v=vk $a[1];[K]::keybd_event($v,[K]::MapVirtualKey($v,0),0,[UIntPtr]::Zero)}
  'up'{$v=vk $a[1];[K]::keybd_event($v,[K]::MapVirtualKey($v,0),2,[UIntPtr]::Zero)}
  'click'{[void][K]::SetCursorPos([int]$a[1],[int]$a[2]);Start-Sleep -m 60;[K]::mouse_event(2,0,0,0,[UIntPtr]::Zero);Start-Sleep -m 40;[K]::mouse_event(4,0,0,0,[UIntPtr]::Zero)}
  'front'{$p=Get-Process $a[1] -ea 0|?{$_.MainWindowHandle -ne 0}|select -First 1;if($p){[void][K]::ShowWindow($p.MainWindowHandle,9);[void][K]::MoveWindow($p.MainWindowHandle,0,0,1020,740,$true);[void][K]::SetForegroundWindow($p.MainWindowHandle)}}
  'shot'{$b=[System.Windows.Forms.SystemInformation]::VirtualScreen;$i=New-Object System.Drawing.Bitmap $b.Width,$b.Height;$g=[System.Drawing.Graphics]::FromImage($i);try{$g.CopyFromScreen(0,0,0,0,$i.Size)}catch{};$i.Save(($l.Substring(5)),[System.Drawing.Imaging.ImageFormat]::Jpeg)}
 }
 [Console]::Out.WriteLine('ok');[Console]::Out.Flush()}
