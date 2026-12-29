const $=s=>document.querySelector(s)
const shop=document.body.className, food=shop==='osteria'
const dialog=$('dialog'),content=$('#content')
const descriptions=['Sculpted walnut shell and ivory bouclé. 82 × 78 × 74 cm.','Smoked oak, satin finish. 95 cm diameter × 36 cm.','Pleated paper shade. 36 × 42 cm. LED bulb included.','Rust velvet and kiln-dried timber. 220 × 92 × 76 cm.']
let items=[],cart=[0,0,0,0]
try{const c=JSON.parse(localStorage.getItem('forma-bag'));if(Array.isArray(c)&&c.length===4&&c.every(x=>Number.isInteger(x)&&x>=0&&x<=99))cart=c}catch{}
async function api(path,data){
 const res=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 return result
}
function openBox(title,html){
 $('#heading').textContent=title
 content.innerHTML=html
 $('#error').textContent=''
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
$('.close').onclick=()=>dialog.close()
function sync(){
 if(food)return
 try{localStorage.setItem('forma-bag',JSON.stringify(cart))}catch{}
 document.querySelectorAll('.action').forEach(el=>el.textContent='Bag ('+cart.reduce((a,b)=>a+b,0)+')')
}
function render(){
 const filter=$('main select')?.value||'All'
 $('#cards').replaceChildren()
 items.forEach((p,i)=>{
  if(filter!=='All'&&filter!==['Seating','Tables','Lighting','Seating'][i])return
  const b=document.createElement('button')
  b.className='card'
  b.innerHTML='<div class="photo p'+i+'"></div><b>'+p.name+' ↗</b><span>BHD '+p.price+' &nbsp; · &nbsp; '+(food?['Pasta','Antipasti','Dolci'][i]:p.stock+' available')+'</span>'
  b.onclick=()=>{
   openBox(p.name,'<div class="photo p'+i+'"></div><p>'+ (food?p.info:descriptions[i])+'</p><button id="add">'+(food?'Reserve a table':cart[i]>=p.stock?'No more available':'Add to bag · BHD '+p.price)+'</button>')
   $('#add').disabled=!food&&cart[i]>=p.stock
   $('#add').onclick=food?reserve:()=>{cart[i]++;sync();bag()}
  }
  $('#cards').append(b)
 })
}
async function refresh(){
 try{items=await api('products');render();$('#notice').textContent=''}
 catch{$('#notice').textContent='Collection unavailable. Reload to retry.'}
}
function bag(){
 if(!items.length)return openBox('Shop unavailable','Reload to retry.')
 let total=0
 const lines=cart.map((q,i)=>{
  if(!q)return ''
  const p=items[i];total+=q*p.price
  return '<div class="row line"><span>'+p.name+' · BHD '+q*p.price+'</span><div><button aria-label="Decrease '+p.name+'" data-step="-1" data-i="'+i+'">−</button> '+q+' <button aria-label="Increase '+p.name+'" data-step="1" data-i="'+i+'" '+(q>=p.stock?'disabled':'')+'>+</button></div></div>'
 }).join('')
 openBox('Your bag',total?lines+'<h3>Total · BHD '+total+'</h3><button id="checkout">Checkout →</button>':'Your bag is empty. Explore the collection to add a piece.')
 content.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{cart[b.dataset.i]+=Number(b.dataset.step);sync();bag()})
 if(total)$('#checkout').onclick=()=>{
  openBox('Studio pickup',lines.replace(/<div><button.*?<\/div>/g,'')+'<p>Pay BHD '+total+' at collection. Collect at the studio tomorrow between 10 am and 6 pm.</p>'+form('Confirm pickup order'))
  submit(()=>({cart}))
 }
}
function form(label,extra=''){
 return '<form>'+extra+'<label>Name<input name="customer" required minlength="2" maxlength="80" autocomplete="name"></label><label>Phone<input type="tel" name="phone" required pattern="[+]?[0-9]{7,15}" placeholder="+973 followed by number" autocomplete="tel"></label><p>Concept business. Use test details only. Records are stored on this server.</p><button type="submit">'+label+'</button></form>'
}
function submit(extra){
 const el=$('form')
 el.onsubmit=async e=>{
  e.preventDefault()
  const button=el.querySelector('button')
  button.disabled=true
  try{
   const result=await api(shop,{...Object.fromEntries(new FormData(el)),...extra()})
   if(!food){cart.fill(0);sync();refresh()}
   openBox(food?'Table reserved':'Order confirmed','<p>'+(food?result.date+' at '+result.time+' · '+result.guests+' guests. Your table is held for 15 minutes.':'Pick up tomorrow from 10 am to 6 pm. Pay BHD '+result.total+' at the studio.')+'</p><small>Keep your reference</small><p style="overflow-wrap:anywhere">'+result.id+'</p>')
  }catch(err){$('#error').textContent=err.message;button.disabled=false}
 }
}
document.querySelectorAll('.action').forEach(b=>b.onclick=bag)
if(!food)$('main select').onchange=render
sync()
refresh()
