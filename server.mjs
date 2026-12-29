import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
const db=new DatabaseSync(process.env.DB_PATH || 'business.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY,shop TEXT,customer TEXT,phone TEXT,details TEXT,status TEXT DEFAULT 'confirmed',created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,name TEXT,price INTEGER,stock INTEGER);
INSERT OR IGNORE INTO products VALUES(0,'Cove lounge chair',185,6),(1,'Mesa coffee table',129,4),(2,'Fold table lamp',48,12),(3,'Terra sofa',395,3)`)
const products=()=>db.prepare('SELECT * FROM products ORDER BY id').all()
function requireThat(ok,msg='Invalid request'){if(!ok)throw Error(msg)}
function transact(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}
}
function submit(shop,b){
 requireThat(typeof b.customer==='string' && b.customer.trim().length>=2 && b.customer.length<=80 && typeof b.phone==='string' && /^\+?[0-9]{7,15}$/.test(b.phone),'Check your name and phone number.')
 let details
 {
  const {cart}=b
  requireThat(Array.isArray(cart)&&cart.length===4&&cart.every(q=>Number.isInteger(q)&&q>=0&&q<=99)&&cart.some(Boolean))
  let total=0
  const items=[]
  for(const p of products()){
   const q=cart[p.id]
   if(!q)continue
   requireThat(q<=p.stock,'Stock changed. Refresh the collection and adjust your bag.')
   db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(q,p.id)
   total+=p.price*q
   items.push({name:p.name,quantity:q,price:p.price})
  }
  details={cart,items,total}
 }
 const id=randomUUID()
 db.prepare('INSERT INTO tickets(id,shop,customer,phone,details) VALUES(?,?,?,?,?)').run(id,shop,b.customer.trim(),b.phone,JSON.stringify(details))
 return {id,...details}
}
function manage(b){
 requireThat(process.env.STAFF_KEY?.length>=20 && b.key===process.env.STAFF_KEY,'Access denied')
 if(b.id){
  const t=db.prepare('SELECT * FROM tickets WHERE id=?').get(b.id)
  requireThat(t&&t.status==='confirmed'&&['cancelled','completed'].includes(b.status))
  if(b.status==='cancelled'&&t.shop==='forma')JSON.parse(t.details).cart.forEach((q,i)=>db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(q,i))
  db.prepare('UPDATE tickets SET status=? WHERE id=?').run(b.status,b.id)
 }
 return db.prepare('SELECT * FROM tickets ORDER BY rowid DESC').all()
}
const assets={'/':'index.html','/staff':'staff.html','/style.css':'style.css','/app.js':'app.js','/photo.png':'photo.png'}
const types={html:'text/html',css:'text/css',js:'text/javascript',png:'image/png'}
const attempts=new Map()
setInterval(()=>attempts.clear(),60000).unref()
createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost')
 function send(status,data,type='application/json'){
  res.writeHead(status,{'Content-Type':type+(type==='image/png'?'':'; charset=utf-8'),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"})
  res.end(Buffer.isBuffer(data)?data:JSON.stringify(data))
 }
 try{
  const path=url.pathname
  if(req.method==='GET'){
   if(Object.hasOwn(assets,path)){const f=assets[path];return send(200,readFileSync(new URL(f,import.meta.url)),types[f.split('.').pop()])}
   if(path==='/api/products')return send(200,products())
   return send(404,{error:'Not found'})
  }
  requireThat(req.method==='POST'&&req.headers['content-type']==='application/json')
  const ip=req.socket.remoteAddress
  attempts.set(ip,(attempts.get(ip)||0)+1)
  requireThat(attempts.get(ip)<=40,'Try again in one minute.')
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;requireThat(raw.length<=4096)}
  const b=JSON.parse(raw)
  requireThat(['/api/forma','/api/staff'].includes(path))
  send(200,transact(()=>path==='/api/staff'?manage(b):submit(path.split('/')[2],b)))
 }catch(e){send(400,{error:e.constructor===Error&&!e.code?e.message:'Check the request and retry.'})}
}).listen(Number(process.env.PORT||4173),process.env.HOST||'127.0.0.1')

