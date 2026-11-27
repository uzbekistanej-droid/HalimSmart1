// Andijon Mobile — kichik Node server (hech qanday npm paket keraksiz, faqat Node 18+)
// Ishga tushirish:  ADMIN_PASSCODE=sening-paroling  node server.js
// Port: PORT env, default 3000
const http=require('http'), fs=require('fs'), path=require('path'), crypto=require('crypto');
const PORT=process.env.PORT||3000;
const ADMIN_PASSCODE=process.env.ADMIN_PASSCODE||'';
const DB_FILE=path.join(__dirname,'db.json');
let db={store:{},orders:[],requests:[],users:[],admin:null};
try{ if(fs.existsSync(DB_FILE)) db=JSON.parse(fs.readFileSync(DB_FILE,'utf8')); }catch{}
db.store=db.store||{}; db.orders=db.orders||[]; db.requests=db.requests||[]; db.users=db.users||[];
function save(){ fs.writeFileSync(DB_FILE, JSON.stringify(db,null,2)); }
function send(res,code,obj){ res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(obj)); }
function body(req){ return new Promise(r=>{let s='';req.on('data',c=>s+=c);req.on('end',()=>{try{r(JSON.parse(s||'{}'))}catch{r({})}})}); }
function hash(p,s){ return crypto.createHash('sha256').update(s+':'+p).digest('hex'); }
function token(){ return crypto.randomBytes(24).toString('hex'); }
const tokens=new Set();
function authed(req){ const h=req.headers.authorization||''; return tokens.has(h.replace('Bearer ','').trim()); }
const server=http.createServer(async (req,res)=>{
  const u=new URL(req.url,'http://x'); const p=u.pathname;
  // --- ADMIN API ---
  if(p==='/api/admin/status') return send(res,200,{initialized: Boolean(ADMIN_PASSCODE||db.admin?.hash), envManaged: Boolean(ADMIN_PASSCODE)});
  if(p==='/api/admin/bootstrap' && req.method==='POST'){ const b=await body(req); if(ADMIN_PASSCODE||db.admin) return send(res,409,{error:'Allaqachon o\'rnatilgan'}); const salt=crypto.randomBytes(8).toString('hex'); db.admin={salt,hash:hash(b.passcode||'',salt)}; save(); const tk=token(); tokens.add(tk); return send(res,200,{token:tk}); }
  if(p==='/api/admin/login' && req.method==='POST'){ const b=await body(req); let ok=false; if(ADMIN_PASSCODE) ok=(b.passcode===ADMIN_PASSCODE); else if(db.admin) ok=(hash(b.passcode||'',db.admin.salt)===db.admin.hash); if(!ok) return send(res,401,{error:'Parol noto\'g\'ri'}); const tk=token(); tokens.add(tk); return send(res,200,{token:tk}); }
  if(p==='/api/admin/change-passcode' && req.method==='POST'){ if(!authed(req)) return send(res,401,{error:'Unauthorized'}); const b=await body(req); if(ADMIN_PASSCODE) return send(res,400,{error:'Parol server sozlamasida (ENV) — hostingda o\'zgartiring'}); const salt=crypto.randomBytes(8).toString('hex'); db.admin={salt,hash:hash(b.newPasscode||b.passcode||'',salt)}; save(); return send(res,200,{ok:true}); }
  // --- STORE ---
  if(p==='/api/store' && req.method==='GET') return send(res,200, Object.keys(db.store).length? db.store : {empty:true});
  if(p==='/api/store' && req.method==='PUT'){ if(!authed(req)) return send(res,401,{error:'Unauthorized'}); const b=await body(req); db.store={...db.store,...b}; save(); return send(res,200,{ok:true}); }
  // --- ORDERS ---
  if(p==='/api/orders' && req.method==='GET'){ if(authed(req)) return send(res,200,{orders:db.orders}); return send(res,200,{orders:[]}); }
  if(p==='/api/orders' && req.method==='POST'){ const b=await body(req); const o={id:'ORD-'+Date.now(),...b,createdAt:new Date().toISOString(),status:b.status||'Yangi'}; db.orders.unshift(o); save(); return send(res,200,{order:o}); }
  if(p.startsWith('/api/orders/') && (req.method==='PATCH'||req.method==='PUT')){ if(!authed(req)) return send(res,401,{}); const b=await body(req); const id=decodeURIComponent(p.split('/')[3]); const o=db.orders.find(x=>String(x.id)===id); if(!o) return send(res,404,{}); Object.assign(o,b); save(); return send(res,200,{order:o}); }
  // --- SERVICE REQUESTS ---
  if(p==='/api/service-requests' && req.method==='GET'){ if(authed(req)) return send(res,200,{requests:db.requests}); return send(res,200,{requests:[]}); }
  if(p==='/api/service-requests' && req.method==='POST'){ const b=await body(req); const r={id:'SRV-'+Date.now(),...b,createdAt:new Date().toISOString(),status:b.status||'Yangi',messages:[]}; db.requests.unshift(r); save(); return send(res,200,{request:r}); }
  if(p.startsWith('/api/service-requests/') && (req.method==='PATCH'||req.method==='PUT')){ const b=await body(req); const id=decodeURIComponent(p.split('/')[3]); const r=db.requests.find(x=>String(x.id)===id); if(!r) return send(res,404,{}); if(!authed(req) && !b.customerMessage) return send(res,401,{}); Object.assign(r,b); if(b.message){ r.messages=r.messages||[]; r.messages.push({text:b.message,from:authed(req)?'admin':'customer',at:new Date().toISOString()}); } save(); return send(res,200,{request:r}); }
  // --- AUTH (mijozlar, oddiy) ---
  if(p==='/api/auth/register' && req.method==='POST'){ const b=await body(req); const user={id:'U'+Date.now(),name:b.name||'',phone:b.phone||'',password:b.password||''}; db.users.push(user); save(); return send(res,200,{user:{id:user.id,name:user.name,phone:user.phone}}); }
  if(p==='/api/auth/login' && req.method==='POST'){ const b=await body(req); const user=db.users.find(x=>x.phone===b.phone&&x.password===b.password); if(!user) return send(res,401,{error:'Telefon yoki parol noto\'g\'ri'}); return send(res,200,{user:{id:user.id,name:user.name,phone:user.phone}}); }
  if(p==='/api/auth/sync' && req.method==='POST'){ return send(res,200,{ok:true}); }
  if(p==='/api/auth/reset-password' && req.method==='POST'){ return send(res,200,{ok:true}); }
  if(p==='/api/fx') return send(res,200,{usd:12900,eur:13114.75,rub:145.41,source:'Google / Global FX'});
  if(p==='/api/chat' && req.method==='POST'){ return send(res,200,{reply:'Assalomu alaykum! Savolingizni yozing, operator tez orada javob beradi.'}); }
  // --- STATIC ---
  if(p==='/am-admin-7x9k2' || p==='/am-admin-7x9k2/'){ res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(__dirname,'index.html'))); }
  let file=p==='/'? 'index.html' : p.replace(/^\//,'');
  const full=path.join(__dirname,file);
  if(!full.startsWith(__dirname)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){ res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(__dirname,'index.html'))); }
  const ext=path.extname(full); const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};
  res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream'}); fs.createReadStream(full).pipe(res);
});
server.listen(PORT,()=>console.log('Andijon Mobile ishlayapti: http://localhost:'+PORT+'  | Admin: http://localhost:'+PORT+'/am-admin-7x9k2'));
