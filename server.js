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
  catch (e) { return { orders: [] }; }
}
function save(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }
let db = load();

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
<style>body{font-family:sans-serif;background:#eef3ee;margin:0;padding:16px;color:#17251f}
h1{color:#17392a;font-size:20px}.card{background:#fff;border-radius:12px;padding:14px;margin:12px 0;box-shadow:0 1px 4px #0002}
button{padding:10px 16px;border:0;border-radius:8px;font-size:15px;cursor:pointer;margin-right:8px}
.ok{background:#1e7a3c;color:#fff}.no{background:#b3261e;color:#fff}
input{padding:10px;border-radius:8px;border:1px solid #999;width:100%;box-sizing:border-box;margin:6px 0}
small{color:#555}.st{font-weight:bold}</style></head><body>
<h1>👑 প্রিমিয়াম অর্ডার — অ্যাডমিন</h1>
<div id="login"><p>অ্যাডমিন পাসওয়ার্ড দিন:</p>
<input type="password" id="pw" placeholder="পাসওয়ার্ড">
<button class="ok" onclick="login()">ঢুকুন</button></div>
<div id="list"></div>
<script>
let PW=sessionStorage.getItem('adminPw')||'';
function login(){PW=document.getElementById('pw').value;sessionStorage.setItem('adminPw',PW);load()}
async function load(){
 const r=await fetch('/api/admin/orders',{headers:{'X-Admin-Password':PW}});
 if(r.status===401){alert('পাসওয়ার্ড ভুল');return}
 document.getElementById('login').style.display='none';
 const d=await r.json();const box=document.getElementById('list');
 if(!d.orders.length){box.innerHTML='<p>কোনো অর্ডার নেই।</p>';return}
 box.innerHTML=d.orders.map(o=>'<div class="card"><b>'+esc(o.name)+'</b> — <span class="st">'+st(o.status)+'</span><br>'+
 '<small>'+new Date(o.time).toLocaleString()+'</small><br>Gmail: '+esc(o.gmail)+'<br>মাধ্যম: '+esc(o.method)+
 '<br>যে নম্বর থেকে টাকা পাঠিয়েছে: <b>'+esc(o.sender)+'</b><br>টাকার পরিমাণ: <b>'+esc(o.amount)+' টাকা</b>'+
 '<br>ট্রানজেকশন আইডি: <b>'+esc(o.trx)+'</b><br>WhatsApp: '+esc(o.wa)+
 (o.status==='pending'?'<br><br><button class="ok" onclick="decide(\\''+o.id+'\\',\\'confirm\\')">✅ Confirm — প্রিমিয়াম চালু করুন</button>'+
 '<button class="no" onclick="decide(\\''+o.id+'\\',\\'reject\\')">❌ Reject</button>':'')+'</div>').join('');
}
function st(s){return s==='pending'?'⏳ অপেক্ষমাণ':s==='confirmed'?'✅ চালু হয়েছে':'❌ বাতিল'}
function esc(s){return String(s||'').replace(/[<>&"]/g,'')}
async function decide(id,action){
 if(!confirm(action==='confirm'?'টাকা যাচাই করেছেন? প্রিমিয়াম চালু হবে।':'অর্ডার বাতিল করবেন?'))return;
 await fetch('/api/admin/decision',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Password':PW},
 body:JSON.stringify({id,action})});load();
}
if(PW)load();
setInterval(()=>{if(PW)load()},30000);
</script></body></html>`;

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
      wa: clean(b.wa, 30), device: clean(b.device, 60),
      status: 'pending'
    };
    if (!o.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.gmail) || !o.sender || !o.trx)
      return send(res, 400, { ok: false, error: 'নাম, Gmail, পাঠানো নম্বর ও ট্রানজেকশন আইডি লাগবে' });
    // একই Gmail-এর পুরনো অপেক্ষমাণ অর্ডার থাকলে সেটাই আপডেট
    const old = db.orders.find(x => x.gmail === o.gmail && x.status === 'pending');
    if (old) Object.assign(old, o, { id: old.id });
    else db.orders.unshift(o);
    save(db);
    return send(res, 200, { ok: true, status: 'pending' });
  }

  // অ্যাপ আনলক হয়েছে কিনা দেখে (Gmail অথবা device id দিয়ে)
  if (url.pathname === '/api/status' && req.method === 'GET') {
    const gmail = clean(url.searchParams.get('gmail'), 120).toLowerCase();
    const device = clean(url.searchParams.get('device'), 60);
    const hit = db.orders.find(o => o.status === 'confirmed' &&
      ((gmail && o.gmail === gmail) || (device && o.device === device)));
    const pend = db.orders.find(o => o.status === 'pending' &&
      ((gmail && o.gmail === gmail) || (device && o.device === device)));
    return send(res, 200, { unlocked: !!hit, pending: !!pend });
  }

  // অ্যাডমিন
  if (url.pathname.startsWith('/api/admin/')) {
    if (req.headers['x-admin-password'] !== ADMIN_PASSWORD)
      return send(res, 401, { ok: false, error: 'পাসওয়ার্ড ভুল' });
    if (url.pathname === '/api/admin/orders')
      return send(res, 200, { orders: db.orders });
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
