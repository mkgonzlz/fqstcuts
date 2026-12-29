# The built app in the engine iPhones use: first visit, clips, 5 edits, then the server goes away and it must open whole from the device.
import http.server,json,os,subprocess,threading,time,shutil
D='/home/claude/fqst/dist';msgs=[];down=[0]
JS=r'''
;(async()=>{const say=m=>fetch('/say',{method:'POST',body:JSON.stringify(m)});try{while(!window.__ready&&!(typeof P!=='undefined'&&P))await new Promise(r=>setTimeout(r,200));await new Promise(r=>setTimeout(r,1500));
const off=new URLSearchParams(location.search).has('t2');
if(!off){const fs=[];for(const n of ['hammer','bag'])fs.push(new File([await(await fetch('/clips2/'+n+'.mp4')).blob()],n+'.mp4',{type:'video/mp4'}));await addClips(fs);await say({step:'clips',c:LIB.map(s=>[s.name,s.info&&s.info.canDecode,s.hasAudio])});
AU.kind='fight';const t0=performance.now();await makeFive();await say({step:'five',err:AU.err,s:Math.round((performance.now()-t0)/1000),E:E.map(e=>[e.clips.length,+e.dur.toFixed(2)])});{const e=blank();e.song=nosong;let x=0;const L=[LIB[0].id,LIB[1].id];let i=0;while(x<110){const s=i%2,len=.2+(i%5)*.12;e.clips.push({...JSON.parse(JSON.stringify(E.find(q=>q.clips.length).clips[0])),id:'zz'+i,s:L[s],in:(i*.37)%4,t:x,len,sp:1,curve:null,frz:0});x+=len;i++}const was=P;P=E[E.length-1]=Object.assign(e,{dur:x});cur=E.length-1;T=20;kick();await new Promise(r=>setTimeout(r,800));
const a0=performance.now();await play(1);const w=Math.round(performance.now()-a0);const g=[];let stop=0;const L2=()=>{g.push([performance.now(),T]);if(!stop)requestAnimationFrame(L2)};L2();await new Promise(r=>setTimeout(r,5000));stop=1;const u=ui;let gap=0;for(let k=1;k<g.length;k++)gap=Math.max(gap,g[k][0]-g[k-1][0]);
await say({step:'play',cuts:i,wait:w,loud,ac:ac&&ac.state,rate:+((g.at(-1)[1]-g[0][1])/((g.at(-1)[0]-g[0][0])/1000)).toFixed(3),frames:g.length,gap:Math.round(gap),fixes:u&&u.fixes,slots:slots.map(s=>[s.fr,s.ok])});pause();P=was;cur=E.indexOf(was);if(cur<0){E[E.length-1]=was;cur=E.length-1}}
edit(()=>{addFx('noir')});await new Promise(r=>setTimeout(r,900));await stashNow();
let n=0;for(let i=0;i<150;i++){n=0;for(const k of await caches.keys())n+=(await(await caches.open(k)).keys()).length;if(n>=225)break;await new Promise(r=>setTimeout(r,1000))}
await say({step:'saved',files:n,sw:!!(await navigator.serviceWorker.getRegistration())?.active,ctrl:!!navigator.serviceWorker.controller,edits:PRJ.length,sizes:LIB.map(s=>s.file.size)})}
else{const c=document.querySelector('canvas');T=1;for(let i=0;i<14;i++){kick();await new Promise(r=>setTimeout(r,250))}await say({step:'offline',edits:PRJ.length,clips:P.clips.length,E:E.length,sizes:LIB.map(s=>s.file&&s.file.size),ver:document.documentElement.dataset.v||''})}
}catch(e){await say({step:'failed',m:String(e),st:(e.stack||'').slice(0,500)})}})()'''
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
    def __init__(s,*a,**k):super().__init__(*a,directory=D,**k)
    def translate_path(s,p):
        p=p.split('?')[0]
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
for q,end,lim in(('','saved',480),('?t2=1','offline',70)):
    b=subprocess.Popen(['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser','--features=+FileSystem,+AccessHandle,+FileSystemWritableStream,+StorageAPI,+StorageAPIEstimate','http://localhost:8140/fqstcuts/'+q],env=env,stdout=-3,stderr=-3)
    for _ in range(lim*2):
        time.sleep(.5)
        if any(m.get('step') in(end,'failed') for m in msgs):break
    subprocess.run(['import','-window','root','/tmp/wk_%s.png'%end],env=env,stderr=-3);b.terminate();b.wait();time.sleep(2);down[0]=1
    if any(m.get('step')=='failed' for m in msgs):break
x.terminate()
