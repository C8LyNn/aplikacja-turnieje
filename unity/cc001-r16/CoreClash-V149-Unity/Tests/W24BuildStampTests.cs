using System;
using System.IO;
using CoreClash.Networking;

// CC-001 W24, 2026-12-04. The team passes the game around as one file; three packages of two days
// spoke the same network protocol and behaved differently. The multiplayer panel now says which
// version a game is: the line the Windows build script writes beside the built game.
public static partial class Program
{
    static void W24BuildStampTests()
    {
        Test("W24 version: the line beside the game is read as a commit and a day, or as nothing",()=>{
            True(BuildStamp.TryParse("2026-12-04 58fdb2b0",out var day,out var commit,out bool changed));
            Eq(new DateTime(2026,12,4),day);Eq("58fdb2b0",commit);False(changed);
            True(BuildStamp.TryParse("  2026-12-04 58fdb2b0+\r\n",out day,out commit,out changed));Eq("58fdb2b0",commit);True(changed);
            Eq("58fdb2b0 · 04.12.2026",BuildStamp.Label("2026-12-04 58fdb2b0"));
            Eq("58fdb2b0+ · 04.12.2026",BuildStamp.Label("2026-12-04 58fdb2b0+"));
            foreach(string bad in new[]{null,"","   ","58fdb2b0","2026-12-04","2026-12-04 58fdb2b0 extra","04.12.2026 58fdb2b0","2026-13-40 58fdb2b0","2026-12-04 58FDB2B0","2026-12-04 zzzzzzzz","2026-12-04 58fd","2026-12-04 58fdb2b0aaaaaaaaaaaa","2026-12-04 +","2026-12-04 58fdb2b0++",new string('1',300)})
            {
                False(BuildStamp.TryParse(bad,out day,out commit,out changed));Eq("",BuildStamp.Label(bad));
            }
            // From a folder: the file's line, and nothing when there is no file or no folder.
            string folder=Path.Combine(Path.GetTempPath(),"cc-build-stamp-"+Guid.NewGuid().ToString("N"));
            try
            {
                Eq("",BuildStamp.Read(folder));Eq("",BuildStamp.Read(null));
                Directory.CreateDirectory(folder);
                Eq("",BuildStamp.Read(folder));
                File.WriteAllText(Path.Combine(folder,BuildStamp.FileName),"2026-12-04 0a1b2c3d");
                Eq("0a1b2c3d · 04.12.2026",BuildStamp.Read(folder));
                File.WriteAllText(Path.Combine(folder,BuildStamp.FileName),"not a stamp");
                Eq("",BuildStamp.Read(folder));
            }
            finally{if(Directory.Exists(folder))Directory.Delete(folder,true);}
        });

        Test("W24 version: the Windows build writes the line, and the multiplayer panel shows it",()=>{
            string script=File.ReadAllText(Path.Combine(projectRoot,"Tools/build.ps1")),panel=File.ReadAllText(Path.Combine(projectRoot,"Assets/CoreClash/Networking/NgoLanLobby.cs"));
            True(script.Contains("'Builds/Windows/CoreClash_Data/StreamingAssets'")&&script.Contains("'"+BuildStamp.FileName+"'"));
            True(script.Contains("rev-parse --short=8 HEAD")&&script.Contains("show -s --format=%cs HEAD"));
            // "+" only for the project's own files: the repository's other folders do not make a build "changed".
            True(script.Contains("status --porcelain -- Assets Packages ProjectSettings"));
            True(panel.Contains("buildLabel=BuildStamp.Read(Application.streamingAssetsPath);"));
            True(panel.Contains("Lang.T(\"Version \",\"Wersja \")+buildLabel"));
            True(panel.Contains("u obu osób ta sama"));
        });
    }
}
