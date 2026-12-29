import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
process.env.DB_PATH=':memory:'
process.env.PORT='4279'
process.env.STAFF_KEY=crypto.randomUUID()
await import('./server.mjs')
const base='http://127.0.0.1:4279'
const api=async(path,data)=>{const r=await fetch(base+'/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});return r.json()}
const buyer={customer:'Test User',phone:'00000000'}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1440,height:960}})
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>console.error(e))
 for(const shop of ['forma']){
  await p.goto(base+'/',{waitUntil:'networkidle'})
  await p.screenshot({path:'desktop.png'})
  await p.setViewportSize({width:390,height:844})
  await p.screenshot({path:'mobile.png',fullPage:true})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.locator('#collection').evaluate(e=>e.scrollIntoView())
  await p.locator('.card').first().click()
  await p.click('#add')
  if(shop==='forma')await p.click('#checkout')
  else await p.waitForSelector('#time option',{state:'attached'})
  await p.fill('[name=customer]',buyer.customer)
  await p.fill('[name=phone]',buyer.phone)
  await p.click('button[type=submit]')
  await p.waitForSelector('dialog small')
  console.log(await p.textContent('#heading'))
  await p.setViewportSize({width:1440,height:960})
 }
 assert((await api('forma',{...buyer,cart:[1,90,0,0]})).error)
 assert.equal((await api('products'))[0].stock,5)
 assert((await api('staff',{})).error)
 const key=process.env.STAFF_KEY
 const t=(await api('staff',{key})).find(t=>t.shop==='forma')
 await api('staff',{key,id:t.id,status:'cancelled'})
 assert.equal((await api('products'))[0].stock,6)
 assert((await api('staff',{key,id:t.id,status:'cancelled'})).error)
 console.log('Rollback, access, cancellation and stock checks passed')
}finally{await browser.close();process.exitCode??=0}
process.exit(0)
