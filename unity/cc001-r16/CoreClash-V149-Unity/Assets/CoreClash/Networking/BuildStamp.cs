using System;
using System.Globalization;
using System.IO;

namespace CoreClash.Networking
{
    // Which version of the game is this? (W24, 2026-12-04.) The owner's team passes the game around
    // as one file, and three packages went out in two days that all speak the same network protocol
    // but do not behave the same (one of them could not host a same-Wi-Fi game at all). "Do we all
    // have the same file?" had no answer on the screen. The Windows build script writes one line
    // beside the built game - the day and the short name of the commit it was built from, with a
    // "+" when files were changed after that commit - and the multiplayer panel shows it.
    // A game built another way has no such line and shows nothing.
    public static class BuildStamp
    {
        public const string FileName="build.txt";
        // "2026-12-04 58fdb2b0" or "2026-12-04 58fdb2b0+".
        public static bool TryParse(string text,out DateTime day,out string commit,out bool changed)
        {
            day=default;commit="";changed=false;
            if(string.IsNullOrWhiteSpace(text)||text.Length>200)return false;
            string[] parts=text.Trim().Split(new[]{' ','\t','\r','\n'},StringSplitOptions.RemoveEmptyEntries);
            if(parts.Length!=2||!DateTime.TryParseExact(parts[0],"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out day))return false;
            string name=parts[1];
            if(name.EndsWith("+",StringComparison.Ordinal)){changed=true;name=name.Substring(0,name.Length-1);}
            if(name.Length<7||name.Length>12)return false;
            foreach(char c in name)if(!(c>='0'&&c<='9'||c>='a'&&c<='f'))return false;
            commit=name;return true;
        }
        // What a player reads: "58fdb2b0 · 04.12.2026" ("58fdb2b0+ · …" for a build with later changes). Empty when unknown.
        public static string Label(string text)=>TryParse(text,out var day,out var commit,out bool changed)?commit+(changed?"+":"")+" · "+day.ToString("dd.MM.yyyy",CultureInfo.InvariantCulture):"";
        // The line beside a built Windows game (its StreamingAssets folder); empty when there is none.
        public static string Read(string folder)
        {
            try{string path=Path.Combine(folder??"",FileName);return File.Exists(path)?Label(File.ReadAllText(path)):"";}
            catch(IOException){return "";}
            catch(UnauthorizedAccessException){return "";}
            catch(ArgumentException){return "";}
        }
    }
}
