using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

static class Launcher
{
    [STAThread]
    static void Main(string[] argv)
    {
        try
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;
            string htmlPath = Path.Combine(baseDir, "outputs", "介休一中·校园漫游.html");
            if (!File.Exists(htmlPath))
            {
                string cache = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "JXYZ_CampusRoam_v32", "offline");
                Directory.CreateDirectory(cache);
                htmlPath = Path.Combine(cache,"campus.html");
                using (Stream data = typeof(Launcher).Assembly.GetManifestResourceStream("campus.html"))
                using (FileStream file = File.Create(htmlPath)) data.CopyTo(file);
            }

            string browser = FindBrowser();
            if (browser == null)
            {
                MessageBox.Show("未检测到 Microsoft Edge 或 Google Chrome，请先安装其中之一。", "介休一中 · 高画质实时漫游", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            string profileDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "JXYZ_CampusRoam_v32");
            Directory.CreateDirectory(profileDir);

            string fileUrl = new Uri(htmlPath).AbsoluteUri + (Array.IndexOf(argv,"--safe")>=0 ? "#safe" : "");
            string args = string.Format(
                "--app=\"{0}\" --user-data-dir=\"{1}\" --no-first-run --no-default-browser-check --force-high-performance-gpu --start-maximized",
                fileUrl, profileDir
            );

            ProcessStartInfo psi = new ProcessStartInfo
            {
                FileName = browser,
                Arguments = args,
                UseShellExecute = false
            };
            Process.Start(psi);
        }
        catch (Exception ex)
        {
            MessageBox.Show("启动失败：\n" + ex.Message, "介休一中 · 高画质实时漫游", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    static string FindBrowser()
    {
        string[] candidates = new[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe")
        };
        foreach (string c in candidates)
        {
            if (File.Exists(c)) return c;
        }
        return null;
    }
}







