using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

static class Launcher
{
    [STAThread]
    static void Main(string[] argv)
    {
        try
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string runtimeRoot = ChooseRuntimeRoot(baseDir);
            string offline = Path.Combine(runtimeRoot, "offline", typeof(Launcher).Module.ModuleVersionId.ToString("N"));
            Directory.CreateDirectory(offline);
            string htmlPath = Path.Combine(offline, "campus.html");
            if (!File.Exists(htmlPath))
            {
                string stagingPath = Path.Combine(offline, Guid.NewGuid().ToString("N") + ".tmp");
                try
                {
                    using (Stream data = typeof(Launcher).Assembly.GetManifestResourceStream("campus.html"))
                    {
                        if (data == null) throw new Exception("未找到内置的教学楼预览页面。");
                        using (FileStream file = File.Create(stagingPath)) data.CopyTo(file);
                    }
                    try { File.Move(stagingPath, htmlPath); }
                    catch (IOException) { if (!File.Exists(htmlPath)) throw; }
                }
                finally { if (File.Exists(stagingPath)) File.Delete(stagingPath); }
            }

            string browser = FindBrowser();
            if (browser == null)
            {
                MessageBox.Show("未检测到 Microsoft Edge 或 Google Chrome，请先安装其中之一。", "介休一中 · 三栋教学楼预览", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            string profileDir = Path.Combine(runtimeRoot, "profile");
            Directory.CreateDirectory(profileDir);
            string fileUrl = new Uri(htmlPath).AbsoluteUri + (Array.IndexOf(argv, "--safe") >= 0 ? "#safe" : "");
            StringBuilder a = new StringBuilder();
            a.Append("--app=").Append(Q(fileUrl)).Append(" ");
            a.Append("--user-data-dir=").Append(Q(profileDir)).Append(" ");
            a.Append("--no-first-run --no-default-browser-check --hide-crash-restore-bubble ");
            a.Append("--disable-features=Translate,msEdgeSidebarV2,msEdgeIdentity,msEdgeCollections,ProfilePicker,msEdgeFirstRunExperience,HttpsUpgrades,HttpsFirstBalancedModeAutoEnable ");
            a.Append("--ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy --use-angle=d3d11 --force_high_performance_gpu --enable-webgl --start-maximized");
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = browser;
            psi.Arguments = a.ToString();
            psi.WorkingDirectory = baseDir;
            psi.UseShellExecute = false;
            Process.Start(psi);
        }
        catch (Exception ex)
        {
            MessageBox.Show("启动失败：\n" + ex.Message, "介休一中 · 三栋教学楼预览", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    static string Q(string value) { return "\"" + value.Replace("\"", "\\\"") + "\""; }

    static string ChooseRuntimeRoot(string baseDir)
    {
        string user = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string dshHome = Environment.GetEnvironmentVariable("DSH_HOME") ?? "";
        string dshWorkspace = string.IsNullOrEmpty(user) ? "" : Path.Combine(user, "Documents", "deepseek-harness", "default-workspace", "JXYZ_TeachingBlocks_Preview");
        string dshCache = string.IsNullOrEmpty(dshHome) ? "" : Path.Combine(dshHome, "JXYZ_TeachingBlocks_Preview");
        string cwdCache = Path.Combine(Environment.CurrentDirectory, ".teaching_preview_cache");
        string[] candidates = new string[] {
            // Normal double-click: per-user cache.
            Path.Combine(local, "JXYZ_TeachingBlocks_Preview"),
            Path.Combine(Path.GetTempPath(), "JXYZ_TeachingBlocks_Preview"),
            // Launched from a restricted session: use the known writable DSH workspace cache.
            dshWorkspace,
            dshCache,
            cwdCache,
            Path.Combine(baseDir, ".teaching_preview_cache"),
            Path.Combine(user, "AppData", "LocalLow", "JXYZ_TeachingBlocks_Preview"),
            Path.Combine(user, "Downloads", "JXYZ_TeachingBlocks_Preview")
        };
        for (int i = 0; i < candidates.Length; i++)
        {
            string c = candidates[i];
            if (string.IsNullOrEmpty(c)) continue;
            try
            {
                Directory.CreateDirectory(c);
                string probe = Path.Combine(c, ".probe");
                File.WriteAllText(probe, "ok"); File.Delete(probe);
                return c;
            }
            catch { }
        }
        return baseDir;
    }

    static string FindBrowser()
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] rels = new string[] {
            @"Microsoft\Edge\Application\msedge.exe",
            @"Google\Chrome\Application\chrome.exe",
            @"Chromium\Application\chrome.exe",
            @"BraveSoftware\Brave-Browser\Application\brave.exe"
        };
        for (int i = 0; i < rels.Length; i++)
        {
            string[] dirs = new string[] { pf86, pf, local };
            for (int j = 0; j < dirs.Length; j++)
            {
                string c = Path.Combine(dirs[j], rels[i]);
                if (File.Exists(c)) return c;
            }
        }
        return null;
    }
}
