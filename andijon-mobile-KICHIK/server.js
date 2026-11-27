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
  if(p==='/api/chat' && req.method==='POST'){
    const b=await body(req);
    const raw=String(b.message||b.text||b.question||'');
    const q=raw.toLowerCase();
    const norm=q.replace(/[^a-z0-9\s\u0400-\u04ff\u0500-\u052f\u2de0-\u2dff\ua640-\ua69f\ufe2f]/gi,' ');
    const has=(...ws)=>ws.some(w=>norm.includes(w));
    const models=[
      {keys:['13 pro','iphone 13'],name:'iPhone 13 Pro'},
      {keys:['14 pro','iphone 14'],name:'iPhone 14 Pro'},
      {keys:['15 pro','iphone 15'],name:'iPhone 15 Pro'},
      {keys:['16 pro max','16 pro'],name:'iPhone 16 Pro / Pro Max'},
      {keys:['iphone 16'],name:'iPhone 16'},
      {keys:['iphone 12'],name:'iPhone 12 Pro'},
      {keys:['iphone 11'],name:'iPhone 11 Pro'},
      {keys:['s25','galaxy s25'],name:'Samsung Galaxy S25 Ultra'},
      {keys:['samsung','galaxy'],name:'Samsung Galaxy'},
      {keys:['redmi','xiaomi'],name:'Xiaomi / Redmi'},
    ];
    const model=models.find(m=>m.keys.some(k=>norm.includes(k)));
    let reply='';
    if(has('admin','admen','administrator')) reply='Admin bilan bog\'lanish uchun shu chatga telefon raqamingizni qoldiring — operator tez orada sizga yozadi. Yoki saytdagi buyurtma / xizmat bo\'limidan murojaat qoldirishingiz mumkin.';
    else if(model && has('bormi','bor mi','mavjud','bormi?','qoldimi','sotuvda')) reply=`Ha, ${model.name} bizda bor ✅ Aniq xotira (128 / 256 / 512 GB) va rangini ayting — hozirgi narx va mavjudligini aytaman. Buyurtma uchun telefon raqamingizni qoldiring.`;
    else if(model) reply=`${model.name} bo\'yicha yordam beraman 👍 Qaysi xotira kerak — 128, 256 yoki 512 GB? Va qaysi rang yoqadi? Shuni yozing, narx va mavjudligini aytaman.`;
    else if(has('salom','assalom','hello','hi','hayrli')) reply='Assalomu alaykum! Andijon Mobile ga xush kelibsiz 👋 Qaysi telefon kerak — iPhone, Samsung yoki Redmi? Modelini yozing, narx va mavjudligini aytaman.';
    else if(has('narx','pul','qancha','nech pul','necha','narxi','summasi')) reply='Qaysi modelning narxini bilmoqchisiz? Masalan: «iPhone 13 Pro narxi qancha?» deb yozing — o\'sha model bo\'yicha hozirgi narxni aytaman. Narx xotira va holatiga qarab farq qiladi.';
    else if(has('yetkazib','dostavka','yetkazish','olib kel')) reply='Ha, yetkazib berish bor 🚚 Andijon shahri ichida tez yetkazamiz, viloyatga ham kelishamiz. Manzilingizni yozing — yetkazib berish narxi va vaqtini aytaman.';
    else if(has('manzil','qayerda','qayer','adres','magazin','do\'kon')) reply='Biz Andijon Mobile — Andijonda ishlaymiz. Aniq manzil va ishlash vaqtini bilish uchun telefon raqamingizni qoldiring, operator manzilni yuboradi.';
    else if(has('kafolat','garant','garantiya')) reply='Ha, kafolat bor ✅ Telefonlar rasmiy IMEI bilan, 12 oylik kafolat beriladi. Qaysi modelga kafolat shartlarini bilmoqchisiz?';
    else if(has('kredit','nasiya',"bo'lib",'rassrochka','muddatli')) reply='Ha, bo\'lib to\'lash / muddatli to\'lov varianti bor 💳 Qaysi modelni olmoqchisiz va qancha muddatga? Shuni yozing — oylik to\'lovni hisoblab beraman.';
    else if(has('aksiya','chegirma','skidka','arzon')) reply='Hozirgi aksiyalar modelga qarab o\'zgaradi 🎁 Qaysi model qiziqtirayapti? Modelni yozing — o\'sha modelda chegirma bormi, aytaman.';
    else if(has('ta\'mir','remont','ekran','batareya','buzildi','singan','almashtirish')) reply='Ta\'mirlash xizmati ham bor 🔧 Telefoningizda nima muammo — ekran, batareya yoki boshqa narsa? Modelini va muammoni yozing — narx va vaqtini aytaman.';
    else if(has('rahmat','raxmat','yaxshi','zo\'r')) reply='Arzimaydi, har doim yordam berishga tayyorman 😊 Yana qaysi telefon kerak bo\'lsa, modelini yozing.';
    else if(has('telefon','nomer','raqam','aloqa','bog\'lan')) reply='Telefon raqamingizni shu yerga yozib qoldiring — operator o\'zi sizga aloqaga chiqadi 📞 Yoki qaysi telefon kerakligini yozing, men hoziroq yordam beraman.';
    else if(has('iphone')) reply='iPhone bo\'yicha yordam beraman 📱 Qaysi model — 13 Pro, 14 Pro, 15 Pro yoki 16 Pro? Xotirasi qancha kerak? Shuni yozing.';
    else if(has('samsung')) reply='Samsung bo\'yicha yordam beraman 📱 Qaysi model kerak — Galaxy S25 Ultra yoki boshqa? Modelini yozing, narx va mavjudligini aytaman.';
    else if(q.trim().length<3) reply='Salom! Qaysi telefon kerakligini yozing — masalan: «iPhone 13 Pro bormi?» yoki «narxi qancha?»';
    else reply=`«${raw.trim().slice(0,60)}» bo\'yicha tushundim 👍 Aniqroq ayting: qaysi model kerak, narxi qiziqtiryaptimi yoki yetkazib berishmi? Masalan: «iPhone 13 Pro bormi?» deb yozing. Telefon raqamingizni qoldirsangiz, operator ham aloqaga chiqadi.`;
    return send(res,200,{reply});
  }
  // --- STATIC ---
  if(p==='/am-admin-7x9k2' || p==='/am-admin-7x9k2/'){ res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(__dirname,'index.html'))); }
  let file=p==='/'? 'index.html' : p.replace(/^\//,'');
  const full=path.join(__dirname,file);
  if(!full.startsWith(__dirname)||!fs.existsSync(full)||fs.statSync(full).isDirectory()){ res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(__dirname,'index.html'))); }
  const ext=path.extname(full); const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};
  res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream'}); fs.createReadStream(full).pipe(res);
});
server.listen(PORT,()=>console.log('Andijon Mobile ishlayapti: http://localhost:'+PORT+'  | Admin: http://localhost:'+PORT+'/am-admin-7x9k2'));

