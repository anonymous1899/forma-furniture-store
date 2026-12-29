import {chromium} from 'playwright-core'
process.env.DB_PATH=':memory:'
process.env.PORT='4297'
await import('./server.mjs')
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1200,height:940}})
p.setDefaultTimeout(6000)
for(const shop of ['forma']){
 await p.goto('http://127.0.0.1:4297/',{waitUntil:'networkidle'})
 const shot=async n=>p.screenshot({path:n+'.png'})
 const food=shop==='osteria'
 await p.locator('#collection').evaluate(e=>e.scrollIntoView())
 await shot(food?'01-menu':'04-collection')
 await p.locator('.card').first().click()
 await shot(food?'02-pasta':'05-chair')
 await p.click('#add')
 if(food)await p.waitForSelector('#time option',{state:'attached'})
 else await p.click('#checkout')
 await shot(food?'03-reservation':'06-pickup')
}
await browser.close()
process.exit()

