import {chromium} from 'playwright-core'
import {DatabaseSync} from 'node:sqlite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync, unlinkSync, rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const food=false
const name=food?'Osteria Sera':'Forma'
const port=food?4348:4349
const url='http://127.0.0.1:'+port
const dir=mkdtempSync(join(tmpdir(),'proof-'))
const dbPath=join(dir,'isolated.sqlite')
const key=crypto.randomUUID()
let server
async function start(){
 server=spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port),STAFF_KEY:key,DB_PATH:dbPath},stdio:'inherit'})
 for(let i=0;i<50;i++){
  await delay(120)
  assert(server.exitCode===null)
  if(await fetch(url).then(r=>r.ok).catch(()=>false))return
 }
 throw Error('Server unavailable')
}
async function stop(){
 if(server?.exitCode===null&&!server.killed){const exit=once(server,'exit');server.kill();await exit}
}
const query=food?
 "SELECT substr(id,1,8) AS ref, status, json_extract(details,'$.date') AS date, json_extract(details,'$.time') AS seating, json_extract(details,'$.guests') AS guests FROM tickets":
 "SELECT substr(id,1,8) AS ref, status, json_extract(details,'$.items[0].name') AS item, json_extract(details,'$.items[0].quantity') AS qty, json_extract(details,'$.total') AS BHD FROM tickets"
const countSQL=food?
 "SELECT 16 - coalesce(sum(json_extract(details,'$.guests')),0) AS available FROM tickets WHERE status!='cancelled' AND json_extract(details,'$.time')='18:00' AND json_extract(details,'$.date')=?":
 "SELECT stock AS available FROM products WHERE id=0"
const observations=[]
async function captureState(stage){
 const r=await fetch(url+(food?'/api/slots':'/api/products'))
 const data=await r.json()
 const available=food?data.slots[0].left:data[0].stock
 const db=new DatabaseSync(dbPath,{readOnly:true})
 try{
  const rows=db.prepare(query).all()
  const count=db.prepare(countSQL).get(...(food?[data.date]:[])).available
  assert.equal(count,available)
  observations.push({stage,count,rows})
 }finally{db.close()}
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 await start()
 await captureState('Before')
 const page=await browser.newPage({viewport:{width:1280,height:960}})
 page.setDefaultTimeout(7000)
 await page.goto(url,{waitUntil:'networkidle'})
 await page.locator('.card').first().click()
 await page.click('#add')
 if(food){
  await page.selectOption('#guests','4')
  await page.selectOption('#time','18:00')
 }else{
  await page.click('[data-step="1"]')
  await page.screenshot({path:'bag.png'})
  await page.click('#checkout')
 }
 await page.fill('[name=customer]','Test Customer')
 await page.fill('[name=phone]','00000000')
 await page.click('button[type=submit]')
 await page.waitForSelector('dialog small')
 const ref=(await page.locator('dialog p').last().textContent()).slice(0,8)
 await page.screenshot({path:'confirmation.png'})
 await captureState('Confirmed')
 await stop()
 await start()
 await captureState('After restart')
 assert.deepEqual(observations[1].rows,observations[2].rows)
 assert.equal(observations[2].rows[0].ref,ref)
 await page.goto(url+'/staff')
 await page.fill('input',key)
 await page.click('form button')
 await page.waitForSelector('article')
 await page.fill('input','')
 assert((await page.locator('article').textContent()).includes(ref))
 await page.screenshot({path:'staff-confirmed.png'})
 await page.fill('input',key)
 page.on('dialog',dialog=>dialog.accept())
 await page.getByText('Mark cancelled').click()
 await page.waitForSelector('article h3:text("cancelled")')
 await page.fill('input','')
 await captureState('Cancelled')
 assert.deepEqual(observations.map(v=>v.count),food?[16,12,12,16]:[6,4,4,6])
 assert.equal(observations[3].rows[0].status,'cancelled')
 await page.screenshot({path:'staff-cancelled.png'})
 await page.setViewportSize({width:1320,height:845})
 await page.setContent(`<style>body{margin:0;background:#faf6ed;color:#2e2723;font:20px Arial;padding:62px}small{letter-spacing:3px}h1{font:54px Georgia;margin:18px 0 30px}section{display:flex;gap:14px;margin:26px 0 38px}article{flex:1;background:#44241c;color:#fff2dc;padding:24px}b{display:block;font:54px Georgia;margin-top:15px}table{width:100%;border-collapse:collapse;text-align:left}td,th{border-bottom:1px solid #d7cdbf;padding:14px 8px}th{text-transform:uppercase;font-size:14px;letter-spacing:2px}pre{font:16px/1.55 monospace;white-space:pre-wrap;background:#eee5d8;padding:18px}</style><small>SQLITE / LOCAL TEST RUN &nbsp; · &nbsp; ${name}</small><h1>${food?'Seats remaining at 18:00':'Cove lounge chairs in stock'}</h1><section></section><table></table><pre></pre><p>Read-only query results from an isolated test database. Counts verified against the customer API.</p>`)
 await page.evaluate(({observations,countSQL})=>{
  const cell=(parent,tag,text)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
  const table=document.querySelector('table')
  const heading=table.insertRow()
  for(const k of ['stage',...Object.keys(observations[1].rows[0])])cell(heading,'th',k)
  for(const v of observations){
   cell(cell(document.querySelector('section'),'article',v.stage),'b',v.count)
   for(const row of v.rows){
    const tr=table.insertRow()
    for(const val of [v.stage,...Object.values(row)])cell(tr,'td',val)
   }
  }
  document.querySelector('pre').textContent=countSQL
 },{observations,countSQL})
 await page.screenshot({path:'sqlite-report.png',fullPage:true})
 console.log(name,observations.map(v=>v.count),ref)
}finally{
 await browser.close()
 await stop()
 unlinkSync(dbPath)
 rmdirSync(dir)
}
