param([int]$Owner)
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class NorthStarInput {
 [StructLayout(LayoutKind.Explicit,Size=20)]
 public struct Event {
  [FieldOffset(0)]public ushort type;
  [FieldOffset(4)]public int down;
  [FieldOffset(4)]public short x;
  [FieldOffset(6)]public short y;
  [FieldOffset(8)]public uint buttons;
  [FieldOffset(10)]public ushort vk;
  [FieldOffset(14)]public ushort ch;
  [FieldOffset(16)]public uint flags;
 }
 [DllImport("kernel32.dll")]static extern IntPtr GetStdHandle(int k);
 [DllImport("kernel32.dll")]static extern bool GetConsoleMode(IntPtr h,out uint m);
 [DllImport("kernel32.dll")]static extern bool SetConsoleMode(IntPtr h,uint m);
 [DllImport("kernel32.dll")]static extern uint WaitForSingleObject(IntPtr h,uint t);
 [DllImport("kernel32.dll")]static extern bool ReadConsoleInputW(IntPtr h,out Event e,uint len,out uint n);
 public static void Run(int pid){
  Process owner=Process.GetProcessById(pid);
  IntPtr h=GetStdHandle(-10);uint mode;
  if(!GetConsoleMode(h,out mode)||!SetConsoleMode(h,(mode|0x98u)&~0x247u))throw new Exception("console unavailable");
  bool pressed=false;
  try{
   while(!owner.HasExited){
    uint r=WaitForSingleObject(h,150);
    if(r==258)continue;
    Event e;uint n;
    if(r!=0||!ReadConsoleInputW(h,out e,1,out n))break;
    if(e.type==2){
     bool left=(e.buttons&1)!=0;
     if(e.flags==4)Console.WriteLine("M "+(((int)e.buttons)<0?65:64)+" 0 0");
     else if(left&&!pressed&&e.flags==0)Console.WriteLine("M 0 "+(e.x+1)+" "+(e.y+1));
     pressed=left;
    }else if(e.type==1&&e.down!=0){
     string k;
     switch(e.vk){
      case 8:k="backspace";break;case 13:k="return";break;case 27:k="escape";break;
      case 33:k="pageup";break;case 34:k="pagedown";break;case 37:k="left";break;
      case 38:k="up";break;case 39:k="right";break;case 40:k="down";break;
      default:if(e.ch<32&&e.ch!=3)continue;k=e.ch==3?"c":"char";break;
     }
     Console.WriteLine("K "+e.ch+" "+k);
    }
   }
  }finally{SetConsoleMode(h,mode);}
 }
}
"@
[NorthStarInput]::Run($Owner)