# The built app in the engine iPhones use: first visit, clips, 5 edits, then the server goes away and it must open whole from the device.
import http.server,json,os,subprocess,threading,time,shutil
D='/home/claude/fqst/dist';msgs=[];down=[0]
JS=r'''
;(async()=>{const say=m=>fetch('/say',{method:'POST',body:JSON.stringify(m)});try{while(!(typeof P!=='undefined'&&P))await new Promise(r=>setTimeout(r,200));await new Promise(r=>setTimeout(r,1200));const get=async(n,ty)=>new File([await(await fetch('/clips2/'+n)).blob()],n.split('/').pop(),{type:ty});const T=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
await addClips([await get('mv/v/P4 short hook.mp4','video/mp4'),await get('hammer.mp4','video/mp4'),await get('mv/v/edited.mp4','video/mp4')]);
for(const [nm,fc] of [['no face',0],['face',1]])for(const s of LIB){delete s.sv;const f=fc?await faceFinder():null,t=performance.now();let last=0;try{await T(survey(s,f,p=>{last=p}),40000);await say({x:[nm,s.name,'ok',Math.round(performance.now()-t),s.sv.p.length,s.sv.c]})}catch(e){await say({x:[nm,s.name,String(e),'at',+last.toFixed(2)]})}}await say({step:'saved'})}catch(e){await say({step:'failed',m:String(e),st:(e.stack||'').slice(0,500)})}})()'''
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def __init__(s,*a,**k):super().__init__(*a,directory=D,**k)
    def translate_path(s,p):
        p=p.split('?')[0]
        import urllib.parse as U
        p=U.unquote(p)
        if p.startswith('/clips2/mv/'):return '/home/claude/mv/t/'+p[11:]
        return '/home/claude/clips2/'+p[8:] if p.startswith('/clips2/') else super().translate_path(p[9:] if p.startswith('/fqstcuts/') else '/none')
    def do_GET(s):
        if down[0]:s.connection.close();return
        if s.path.split('?')[0].endswith('/app.js'):
            b=open(s.translate_path(s.path)).read()+JS;b=b.encode();s.send_response(200);s.send_header('content-type','text/javascript');s.send_header('content-length',str(len(b)));s.end_headers();s.wfile.write(b);return
        super().do_GET()
    def do_POST(s):
        msgs.append(json.loads(s.rfile.read(int(s.headers['content-length']))));print(json.dumps(msgs[-1])[:700],flush=True);s.send_response(204);s.end_headers()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8140),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
home='/tmp/wkhome2';shutil.rmtree(home,ignore_errors=True);os.makedirs(home)
env=dict(os.environ,HOME=home,XDG_DATA_HOME=home+'/d',XDG_CACHE_HOME=home+'/c',DISPLAY=':81',WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS='1',LIBGL_ALWAYS_SOFTWARE='1',GDK_BACKEND='x11',no_proxy='127.0.0.1,localhost');[env.pop(k,None) for k in('http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY')]
x=subprocess.Popen(['Xvfb',':81','-screen','0','900x900x24'],stdout=-3,stderr=-3);time.sleep(1)
for q,end,lim in(('','saved',300),):
    b=subprocess.Popen(['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','--features=+FileSystem,+AccessHandle,+FileSystemWritableStream,+StorageAPI,+StorageAPIEstimate','http://localhost:8140/fqstcuts/'+q],env=env,stdout=-3,stderr=-3)
    for _ in range(lim*2):
        time.sleep(.5)
        if any(m.get('step') in(end,'failed') for m in msgs):break
    subprocess.run(['import','-window','root','/tmp/wk_%s.png'%end],env=env,stderr=-3);b.terminate();b.wait();time.sleep(2);down[0]=1
    if any(m.get('step')=='failed' for m in msgs):break
x.terminate()
