// CampusViewer offline launcher. Compiles with the Windows .NET Framework 4.x C# compiler.
// Service lifetime is bound to a private stdin pipe, never an arbitrary port or process.
using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Drawing;
using System.Text;
using System.Net;
using System.Windows.Forms;
using System.Text.RegularExpressions;
using System.Reflection;
[assembly: AssemblyTitle("深境 · 深圳大学城")]
[assembly: AssemblyProduct("深境")]
[assembly: AssemblyVersion("1.2.0.0")]
class CampusViewer {
 static readonly string home=AppDomain.CurrentDomain.BaseDirectory;
 static readonly string app=Path.Combine(home,"应用");

 static Process service;
 static readonly StringBuilder error=new StringBuilder();
 static bool desktop;
 static readonly System.Collections.Generic.Dictionary<string,DateTime> active=new System.Collections.Generic.Dictionary<string,DateTime>();
 static DateTime lastContact=DateTime.MinValue;
 static void OpenViewer(string url) {
    // Delegate the validated loopback URL to Windows. No browser detection or custom profiles.
    using(Process opened=Process.Start(new ProcessStartInfo(url){UseShellExecute=true})){}
 }
 static void Supervise(string url) {
   var panel=new Form(){Text="深境 · 本机服务",ClientSize=new Size(452,194),FormBorderStyle=FormBorderStyle.FixedDialog,
      MaximizeBox=false,StartPosition=FormStartPosition.CenterScreen,Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),
      BackColor=Color.FromArgb(20,38,55),ForeColor=Color.White,Font=new Font("Microsoft YaHei UI",10)};
   var info=new Label(){Text="正在打开深圳大学城",Location=new Point(24,21),Size=new Size(410,32),Font=new Font("Microsoft YaHei UI",13,FontStyle.Bold)};
   var address=new TextBox(){Text=url,Location=new Point(26,62),Size=new Size(400,27),ReadOnly=true,BorderStyle=BorderStyle.None,BackColor=panel.BackColor,ForeColor=Color.FromArgb(201,220,230)};
   var open=new Button(){Text="在浏览器中打开",Bounds=new Rectangle(26,118,210,44),FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(240,196,143),ForeColor=Color.FromArgb(20,38,55)};
   var exit=new Button(){Text="结束本机服务",Bounds=new Rectangle(252,118,172,44),FlatStyle=FlatStyle.Flat};
   panel.Controls.AddRange(new Control[]{info,address,open,exit});
   var timer=new System.Windows.Forms.Timer(){Interval=500};
   var watch=Stopwatch.StartNew();
   bool received=false, fallback=false, warned=false;
   open.Click+=delegate{try{OpenViewer(url);}catch{address.SelectAll();address.Focus();info.Text="请复制下方网址到浏览器";}};
   exit.Click+=delegate{panel.Close();};
   panel.Shown+=delegate{
     try{OpenViewer(url);}catch{fallback=true;info.Text="请复制下方网址到浏览器";address.SelectAll();address.Focus();}
     timer.Start();
   };
   timer.Tick+=delegate{
     if(service.HasExited){timer.Stop();info.Text="本机服务已停止，请关闭后重新启动";open.Enabled=false;return;}
     lock(active){
       if(active.Count>0){
         if(!received){info.Text="深境正在运行 · 关闭本窗口将结束服务";panel.WindowState=FormWindowState.Minimized;received=true;}
         if((DateTime.UtcNow-lastContact).TotalMinutes>5&&!warned){warned=true;info.Text="页面暂停响应，可重新打开或退出";}
       }else if(lastContact!=DateTime.MinValue&&(DateTime.UtcNow-lastContact).TotalSeconds>4){
         timer.Stop();panel.Close();
       }else if(!fallback&&watch.Elapsed.TotalSeconds>12&&lastContact==DateTime.MinValue){
         // First-time shader compilation can exceed 12 seconds.
         // Offer a manual retry instead of starting a second browser or scene.
         fallback=true;info.Text="若未出现沙盘，可在浏览器中打开";
       }
     }
   };
   Application.Run(panel);timer.Dispose();panel.Dispose();
 }
 static string Get(string url) {
    HttpWebRequest q=(HttpWebRequest)WebRequest.Create(url);
    q.Proxy=null;q.Timeout=20000;q.KeepAlive=false;q.AllowAutoRedirect=false;
    using(var r=q.GetResponse())using(var t=new StreamReader(r.GetResponseStream(),Encoding.UTF8))return t.ReadToEnd();
 }
 static string Start(){
    string exe=Path.Combine(app,@"Runtime\python\python.exe");
    foreach(var f in new[]{exe,@"web\utsz\index.html",@"server.py",@"web\utsz\mesh\footprints.json.gz",@"web\utsz\mesh\fine\plan.json",@"web\utsz\app.js"})
        if(!File.Exists(Path.Combine(app,f)))throw new Exception("文件不完整。请先完整解压整个交付目录，并保留启动程序旁的“应用”文件夹。\n\n"+f);
    var p=new ProcessStartInfo(exe,@"-I -B -u -X utf8 server.py --no-open --managed"+(desktop?" --desktop":""));
    p.WorkingDirectory=app;p.UseShellExecute=false;p.CreateNoWindow=true;
    p.RedirectStandardInput=true;p.RedirectStandardOutput=true;p.RedirectStandardError=true;
    p.StandardOutputEncoding=p.StandardErrorEncoding=Encoding.UTF8;
    foreach(var env in new[]{"PYTHONPATH","PYTHONHOME"}) p.EnvironmentVariables.Remove(env);
    p.EnvironmentVariables["PATH"]=Environment.SystemDirectory+";"+Environment.GetEnvironmentVariable("SystemRoot");
    string url=null;
    var ready=new ManualResetEvent(false);
    service=new Process();service.StartInfo=p;
    service.OutputDataReceived+=delegate(object s,DataReceivedEventArgs v){
       if(v.Data!=null && v.Data.StartsWith("window ")){
           string[] fields=v.Data.Split(' ');
           if(fields.Length==3)lock(active){
               lastContact=DateTime.UtcNow;
               if(fields[2]=="open")active[fields[1]]=lastContact;
               else active.Remove(fields[1]);
               var expired=new System.Collections.Generic.List<string>();
               foreach(var item in active)if((lastContact-item.Value).TotalMinutes>5)expired.Add(item.Key);
               foreach(var key in expired)active.Remove(key);
           }
           return;
       }
       if(v.Data==null || Regex.IsMatch(v.Data,@"^http://127\.0\.0\.1:[0-9]{1,5}/$")){
           if(v.Data!=null)url=v.Data;ready.Set();
       }
    };
    service.ErrorDataReceived+=delegate(object s,DataReceivedEventArgs v){
       if(v.Data!=null)lock(error){if(error.Length<4096)error.AppendLine(v.Data);}
    };
    service.Start();service.BeginErrorReadLine();service.BeginOutputReadLine();
    if(!ready.WaitOne(45000)||url==null)throw new Exception("本机服务启动失败，请检查交付文件是否完整以及安全软件提示。");
    if(!Get(url).Contains("campusLight")||!Get(url+"app.js").Contains("directory"))
       throw new Exception("校园资源未能加载，请检查文件是否完整。");
    return url;
 }
 static void Stop(){
    if(service==null)return;
    try{service.StandardInput.Close();if(!service.WaitForExit(5000))service.Kill();}catch{}
    service.Dispose();service=null;
 }
 [STAThread] public static int Main(string[] args){
    bool cli=args.Length==1&&(args[0]=="--serve"||args[0]=="--check");
    Mutex gate=null;
    try{
       if(cli){
          var url=Start();
          Console.WriteLine(url);Console.Out.Flush();
          if(args[0]=="--serve")Console.ReadLine();
          return 0;
       }
       bool first;
       gate=new Mutex(true,@"Local\CampusViewer_UTSZ_Portable",out first);
       if(!first){MessageBox.Show("深境已在运行。请从任务栏切回深圳大学城。","深境");return 0;}
       Application.EnableVisualStyles();
       Application.SetCompatibleTextRenderingDefault(false);
       desktop=true;
       var splash=new Form(){Text="深境 · 深圳大学城",ClientSize=new Size(474,182),
          FormBorderStyle=FormBorderStyle.FixedDialog,StartPosition=FormStartPosition.CenterScreen,
          Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),BackColor=Color.FromArgb(20,38,55),
          MaximizeBox=false,MinimizeBox=false,ControlBox=false};
       splash.Controls.Add(new Label(){Text="深境    /    深圳大学城",AutoSize=true,Location=new Point(28,30),Font=new Font("Microsoft YaHei UI",16,FontStyle.Bold),ForeColor=Color.White});
       splash.Controls.Add(new Label(){Text="正在载入校园、地标与室内场景",AutoSize=true,Location=new Point(29,92),Font=new Font("Microsoft YaHei UI",10),ForeColor=Color.FromArgb(186,211,216)});
       splash.Controls.Add(new ProgressBar(){Location=new Point(32,140),Size=new Size(410,5),Style=ProgressBarStyle.Marquee});
       splash.Show();splash.Refresh();
       string addr=null;Exception failure=null;
       Thread t=new Thread(delegate(){try{addr=Start();}catch(Exception e){failure=e;}});
       t.Start();
       while(!t.Join(40))Application.DoEvents();
       splash.Dispose();
       if(failure!=null)throw failure;
       Supervise(addr);
       return 0;
    }catch(Exception e){
       if(cli)Console.Error.WriteLine(e.Message);
       else MessageBox.Show(e.Message,"深境 · 无法启动",MessageBoxButtons.OK,MessageBoxIcon.Warning);
       return 1;
    }finally{Stop();if(gate!=null)gate.Dispose();}
 }
}
