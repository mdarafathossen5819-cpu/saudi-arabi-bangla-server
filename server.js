// সৌদি আরবি বাংলা — প্রিমিয়াম অর্ডার সার্ভার (কোনো প্যাকেজ লাগবে না, শুধু Node.js)
// চালানো: ADMIN_PASSWORD=আপনার-গোপন-পাসওয়ার্ড node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-please';
const DB_FILE = path.join(__dirname, 'orders.json');

function load() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) { return { orders: [], installs: [] }; }
}
function save(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
let db = load(); if(!db.installs) db.installs=[]; if(!db.orders) db.orders=[];

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password'
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise(resolve => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 100000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { resolve({}); } });
  });
}
const clean = (v, n) => String(v || '').trim().slice(0, n || 200);

const ADMIN_HTML = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>অ্যাডমিন — সৌদি আরবি বাংলা</title>
<style>body{font-family:sans-serif;background:#eef3ee;margin:0;padding:16px;color:#17251f;max-width:900px;margin:auto}
h1{color:#17392a;font-size:21px}h2{color:#17392a;font-size:17px;margin:20px 0 6px}
.card{background:#fff;border-radius:12px;padding:14px;margin:10px 0;box-shadow:0 1px 4px #0002}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.num{font-size:28px;font-weight:bold;color:#0d4a36}.lbl{color:#555;font-size:13px}
button{padding:10px 16px;border:0;border-radius:8px;font-size:15px;cursor:pointer;margin-right:8px}
.ok{background:#1e7a3c;color:#fff}.no{background:#b3261e;color:#fff}
input{padding:11px;border-radius:8px;border:1px solid #999;width:100%;box-sizing:border-box;margin:6px 0;font-size:15px}
small{color:#555}.st{font-weight:bold}table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden}
td,th{padding:9px;text-align:left;border-bottom:1px solid #e3e8e3;font-size:14px}</style></head><body>
<h1>👑 সৌদি আরবি বাংলা — অ্যাডমিন প্যানেল</h1>
<div id="login"><p>অ্যাডমিন পাসওয়ার্ড দিন:</p>
<input type="password" id="pw" placeholder="পাসওয়ার্ড">
<button class="ok" onclick="login()">ঢুকুন</button></div>
<div id="list"></div>
<script>
let PW=sessionStorage.getItem('adminPw')||'', DATA=null;
function login(){PW=document.getElementById('pw').value;sessionStorage.setItem('adminPw',PW);load()}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function st(s){return s==='pending'?'⏳ অপেক্ষমাণ':s==='confirmed'?'✅ চালু হয়েছে':'❌ বাতিল'}
function tbl(title,obj){const e=Object.entries(obj||{}).sort((a,b)=>b[1]-a[1]);if(!e.length)return '';
 return '<h2>'+title+'</h2><table>'+e.map(x=>'<tr><td>'+esc(x[0])+'</td><td><b>'+x[1]+'</b></td></tr>').join('')+'</table>'}
function devices(q){const ins=(DATA.installs||[]).filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
 return ins.slice(0,300).map(x=>'<div class="card"><b>📱 '+esc(x.model||'অজানা ফোন')+'</b><br>'+
 'Android '+esc(x.android||'-')+' · অ্যাপ ভার্সন '+esc(x.appVersion||'-')+' · খুলেছে '+(x.visits||1)+' বার<br>'+
 '🌍 '+esc(x.country||'অজানা দেশ')+(x.city?', '+esc(x.city):'')+' <small>(IP থেকে আনুমানিক, সঠিক ঠিকানা নয়)</small><br>'+
 '<small>'+(x.code?'প্রোফাইল কোড: <b>'+esc(x.code)+'</b><br>':'')+'প্রথম: '+new Date(x.firstSeen).toLocaleString()+'<br>শেষ: '+new Date(x.lastSeen).toLocaleString()+'<br>ID: '+esc(x.id)+'</small></div>').join('')||'<p>কোনো ডিভাইস পাওয়া যায়নি।</p>'}
async function load(){
 const r=await fetch('/api/admin/orders',{headers:{'X-Admin-Password':PW}});
 if(r.status===401){alert('পাসওয়ার্ড ভুল');return}
 document.getElementById('login').style.display='none';
 DATA=await r.json();const m=DATA.summary||{};const box=document.getElementById('list');
 let h='<div class="grid">'+
 '<div class="card"><div class="num">'+(m.totalInstalls||0)+'</div><div class="lbl">মোট ইনস্টল ডিভাইস<br>(অ্যাপ খুলেছে এমন)</div></div>'+
 '<div class="card"><div class="num">'+(m.todayUsers||0)+'</div><div class="lbl">আজকের ব্যবহারকারী<br>(সৌদি সময়)</div></div>'+
 '<div class="card"><div class="num">'+(m.newToday||0)+'</div><div class="lbl">আজ নতুন ইনস্টল</div></div>'+
 '<div class="card"><div class="num">'+(m.active7d||0)+'</div><div class="lbl">শেষ ৭ দিনে ব্যবহারকারী</div></div>'+
 '<div class="card"><div class="num">'+(m.pendingOrders||0)+'</div><div class="lbl">অপেক্ষমাণ অর্ডার</div></div>'+
 '<div class="card"><div class="num">'+(m.confirmedOrders||0)+'</div><div class="lbl">প্রিমিয়াম চালু হয়েছে</div></div></div>';
 h+=tbl('🌍 দেশ অনুযায়ী',m.byCountry)+tbl('🏙️ শহর অনুযায়ী (আনুমানিক)',m.byCity)+
    tbl('📱 ফোনের মডেল অনুযায়ী',m.byModel)+tbl('🔢 অ্যাপ ভার্সন অনুযায়ী',m.byVersion);
 h+='<h2>📱 সব ডিভাইসের তালিকা</h2><input placeholder="ফোন / দেশ / শহর দিয়ে খুঁজুন" oninput="document.getElementById(\\'devs\\').innerHTML=devices(this.value)"><div id="devs">'+devices('')+'</div>';
 h+='<h2>🔓 প্রোফাইল কোড দিয়ে প্রিমিয়াম চালু করুন</h2><div class="card"><p>ক্রেতা WhatsApp-এ যে ৭ সংখ্যার প্রোফাইল কোড পাঠিয়েছে, টাকা যাচাই করে সেই কোড এখানে বসিয়ে চালু করুন।</p><input id="ucode" inputmode="numeric" maxlength="7" placeholder="৭ সংখ্যার কোড, যেমন 1234567"><button class="ok" onclick="unlockCode()">✅ এই কোডে প্রিমিয়াম চালু করুন</button></div>';
 h+='<h2>👑 প্রিমিয়াম অর্ডার</h2>';
 h+=DATA.orders.length?DATA.orders.map(o=>'<div class="card"><b>'+esc(o.name)+'</b> — <span class="st">'+st(o.status)+'</span><br>'+
 '<small>'+new Date(o.time).toLocaleString()+'</small><br>মাধ্যম: '+esc(o.method)+
 '<br>যে নম্বর থেকে টাকা পাঠিয়েছে: <b>'+esc(o.sender)+'</b><br>টাকার পরিমাণ: <b>'+esc(o.amount)+' টাকা</b>'+
 '<br>ট্রানজেকশন আইডি: <b>'+esc(o.trx)+'</b>'+(o.code?'<br>প্রোফাইল কোড: <b>'+esc(o.code)+'</b>':'')+
 (o.status==='pending'?'<br><br><button class="ok" onclick="decide(\\''+o.id+'\\',\\'confirm\\')">✅ Confirm — প্রিমিয়াম চালু করুন</button>'+
 '<button class="no" onclick="decide(\\''+o.id+'\\',\\'reject\\')">❌ Reject</button>':'')+'</div>').join(''):'<p>কোনো অর্ডার নেই।</p>';
 h+='<p><small>গোপনীয়তা: GPS বা সঠিক ঠিকানা নেওয়া হয় না। দেশ/শহর IP থেকে আনুমানিক। IP ঠিকানা সেভ করা হয় না।</small></p>';
 box.innerHTML=h;
}
async function unlockCode(){const c=document.getElementById('ucode').value.trim();if(!/^[0-9]{7}$/.test(c)){alert('৭ সংখ্যার কোড বসান');return}if(!confirm('টাকা যাচাই করেছেন? কোড '+c+'-এ প্রিমিয়াম চালু হবে।'))return;const r=await fetch('/api/admin/unlock-code',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Password':PW},body:JSON.stringify({code:c})});const d=await r.json();alert(d.ok?'✅ প্রিমিয়াম চালু হয়েছে, কোড: '+c:'হয়নি: '+(d.error||''));load()}
async function decide(id,action){
 if(!confirm(action==='confirm'?'টাকা যাচাই করেছেন? প্রিমিয়াম চালু হবে।':'অর্ডার বাতিল করবেন?'))return;
 await fetch('/api/admin/decision',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Password':PW},
 body:JSON.stringify({id,action})});load();
}
if(PW)load();
setInterval(()=>{if(PW)load()},60000);
</script></body></html>`;



function riyadhDay(t){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t))}
function summary(){
  const today=riyadhDay(Date.now()), weekAgo=Date.now()-7*864e5;
  const count=(fn)=>{const o={};db.installs.forEach(x=>{const k=fn(x)||'অজানা';o[k]=(o[k]||0)+1});return o};
  return {
    totalInstalls:db.installs.length,
    todayUsers:db.installs.filter(x=>riyadhDay(x.lastSeen)===today).length,
    newToday:db.installs.filter(x=>riyadhDay(x.firstSeen)===today).length,
    active7d:db.installs.filter(x=>x.lastSeen>=weekAgo).length,
    pendingOrders:db.orders.filter(o=>o.status==='pending').length,
    confirmedOrders:db.orders.filter(o=>o.status==='confirmed').length,
    byCountry:count(x=>x.country), byCity:count(x=>x.city),
    byModel:count(x=>x.model), byVersion:count(x=>x.appVersion)
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (url.pathname === '/' ) return send(res, 200, 'সৌদি আরবি বাংলা সার্ভার চলছে। অ্যাডমিন: /admin', 'text/plain; charset=utf-8');
  if (url.pathname === '/admin') return send(res, 200, ADMIN_HTML, 'text/html; charset=utf-8');

  // ক্রেতা অর্ডার পাঠায়
  if (url.pathname === '/api/order' && req.method === 'POST') {
    const b = await readBody(req);
    const o = {
      id: crypto.randomBytes(6).toString('hex'),
      time: Date.now(),
      name: clean(b.name, 100), gmail: clean(b.gmail, 120).toLowerCase(),
      method: clean(b.method, 20), sender: clean(b.sender, 30),
      amount: clean(b.amount, 20), trx: clean(b.trx, 60),
      wa: clean(b.wa, 30), device: clean(b.device, 60), code: clean(b.code, 7),
      status: 'pending'
    };
    if (!o.name || !o.sender || !o.trx)
      return send(res, 400, { ok: false, error: 'নাম, পাঠানো নম্বর ও ট্রানজেকশন আইডি লাগবে' });
    const old = db.orders.find(x => x.device && x.device === o.device && x.status === 'pending');
    if (old) Object.assign(old, o, { id: old.id });
    else db.orders.unshift(o);
    save(db);
    return send(res, 200, { ok: true, status: 'pending' });
  }


  if (url.pathname === '/api/ping' && req.method === 'POST') {
    const b = await readBody(req);
    const id = clean(b.installId, 80); if (!id) return send(res, 400, { ok: false });
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    let inst = db.installs.find(x => x.id === id);
    if (!inst) { inst = { id, firstSeen: Date.now(), visits: 0 }; db.installs.unshift(inst); }
    inst.model = clean(b.model, 80) || inst.model || '';
    inst.android = clean(b.android, 20) || inst.android || '';
    inst.appVersion = clean(b.appVersion, 20) || inst.appVersion || '';
    if (/^[0-9]{7}$/.test(clean(b.code,7))) inst.code = clean(b.code,7);
    inst.lastSeen = Date.now(); inst.visits = (inst.visits || 0) + 1;
    delete inst.ip; // গোপনীয়তা: IP সেভ করা হয় না, শুধু আনুমানিক দেশ/শহর
    save(db);
    if (ip && (!inst.country || Date.now() - (inst.geoAt || 0) > 864e5)) {
      try {
        const r = await fetch('http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=country,city', { signal: AbortSignal.timeout(3000) });
        const g = await r.json();
        if (g.country) { inst.country = g.country; inst.city = g.city || ''; inst.geoAt = Date.now(); save(db); }
      } catch (e) {}
    }
    return send(res, 200, { ok: true });
  }
  // অ্যাপ আনলক হয়েছে কিনা দেখে (Gmail অথবা device id দিয়ে)
  if (url.pathname === '/api/status' && req.method === 'GET') {
    const gmail = clean(url.searchParams.get('gmail'), 120).toLowerCase();
    const device = clean(url.searchParams.get('device'), 60);
    const code = clean(url.searchParams.get('code'), 7);
    const match = o => (gmail && o.gmail === gmail) || (device && o.device === device) || (/^[0-9]{7}$/.test(code) && o.code === code);
    const hit = db.orders.find(o => o.status === 'confirmed' && match(o));
    const pend = db.orders.find(o => o.status === 'pending' && match(o));
    return send(res, 200, { unlocked: !!hit, pending: !!pend });
  }

  // অ্যাডমিন
  if (url.pathname.startsWith('/api/admin/')) {
    if (req.headers['x-admin-password'] !== ADMIN_PASSWORD)
      return send(res, 401, { ok: false, error: 'পাসওয়ার্ড ভুল' });
    if (url.pathname === '/api/admin/orders')
      return send(res, 200, { orders: db.orders, installs: [...db.installs].sort((a,b)=>b.lastSeen-a.lastSeen), summary: summary() });
    if (url.pathname === '/api/admin/unlock-code' && req.method === 'POST') {
      const b = await readBody(req);
      const code = clean(b.code, 7);
      if (!/^[0-9]{7}$/.test(code)) return send(res, 400, { ok: false, error: '৭ সংখ্যার কোড লাগবে' });
      let o = db.orders.find(x => x.code === code);
      if (o) { o.status = 'confirmed'; o.decidedAt = Date.now(); }
      else { o = { id: crypto.randomBytes(6).toString('hex'), time: Date.now(), name: 'WhatsApp (Play Store)', gmail: '', method: 'WhatsApp', sender: '', amount: '499', trx: '', wa: '', device: '', code, status: 'confirmed', decidedAt: Date.now() }; db.orders.unshift(o); }
      save(db);
      return send(res, 200, { ok: true, code, status: 'confirmed' });
    }
    if (url.pathname === '/api/admin/decision' && req.method === 'POST') {
      const b = await readBody(req);
      const o = db.orders.find(x => x.id === b.id);
      if (!o) return send(res, 404, { ok: false });
      o.status = b.action === 'confirm' ? 'confirmed' : 'rejected';
      o.decidedAt = Date.now();
      save(db);
      return send(res, 200, { ok: true, status: o.status });
    }
  }
  send(res, 404, { ok: false, error: 'not found' });
});
server.listen(PORT, () => console.log('Server running on port ' + PORT));
