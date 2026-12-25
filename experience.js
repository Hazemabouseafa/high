let serviceIndex=0
const rides=['fixed','bus','sedan']
const rideText=[
 ['خطوط ثابتة','رحلتك أسهل','مع هاي سبيد','اختار محطتك وميعادك واحجز مقعدك في باص ١٤ راكب.','Fixed routes','Your trip,','made simple','Pick a stop and book a seat on a 14-seat shuttle.'],
 ['باص خاص','كلّكم سوا','في رحلة واحدة','حدّد خط السير وعدد الركاب واطلب عرض سعر للمجموعة.','Private coach','Travel better','together','Choose your route and request a group quote.'],
 ['ملاكي خاص','وقتك ليك','والطريق علينا','اختار نقطة الركوب والوصول واطلب عربية خاصة لمشوارك.','Private car','Your time,','your ride','Choose your pickup and destination for a private car.']
]
function headline(){
 const [,first,second,sub]=rideText[serviceIndex].slice(lang?4:0)
 return '<h1>'+first+'<br><em>'+second+'</em><i>.</i></h1><p>'+sub+'</p>'+B('watchGuide',lang?'How to book?':'إزاي تحجز؟','circle-play','watchGuide')
}
function categoryTabs(){
 return rides.map((ride,i)=>'<button type="button" data-a="category" data-id="'+i+'" aria-pressed="'+(serviceIndex===i)+'">'+I(['bus-front','bus','car-front'][i])+rideText[i][lang?4:0]+'</button>').join('')
}
function heroPicker(){
 return '<div class="shotNav" dir="ltr">'+B('backShot','','arrow-left')+'<span>0'+(serviceIndex+1)+'</span><b><i style="width:'+((serviceIndex+1)*100/3)+'%"></i></b>03'+B('nextShot','','arrow-right')+'</div>'
}
function renderPrivate(){
 const el=$('.privateCall')
 if(!el)return
 el.hidden=!serviceIndex
 $('#search').hidden=!!serviceIndex
 el.innerHTML=serviceIndex?'<div><strong>'+rideText[serviceIndex][lang?4:0]+'</strong><small>'+(lang?'Choose your pickup, destination and date':'حدّد مكان التحرك والوصول وموعد الرحلة')+'</small></div>'+B('service',lang?'Request a quote':'اطلب عرض سعر','arrow-left','orange',rides[serviceIndex]):''
}
function switchCategory(a,id){
 const index=a==='category'?Number(id):(serviceIndex+(a==='nextShot'?1:2))%3
 if(index===serviceIndex)return
 serviceIndex=index
 const stage=$('.stage')
 stage.dataset.ride=rides[index]
 stage.querySelector('.copy').innerHTML=headline()
 stage.querySelector('.shotNav').outerHTML=heroPicker()
 stage.querySelectorAll('.categories button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
 renderPrivate()
 icons()
 labelTools()
 if(!reduced)gsap.from('.copy>*',{y:18,opacity:0,duration:.47,ease:'power3.out',stagger:.07})
}
function labelTools(){
 const labels={nextShot:'المشهد التالي',backShot:'المشهد السابق',swap:'تبديل المحطتين',menu:'قائمة الحساب',home:'الرئيسية',down:'استكشف الرحلات',googleLogin:'دخول بجوجل',close:'إغلاق'}
 document.querySelectorAll('button[data-a]').forEach(el=>{
  if(!el.textContent.trim()&&labels[el.dataset.a])el.setAttribute('aria-label',labels[el.dataset.a])
 })
}
function updateTravelDate(){
 const input=document.querySelector('#search input[name=day]')
 if(!input||typeof input.showPicker!=='function')return
 let dateText=input.nextElementSibling
 if(!dateText){
  input.parentElement.classList.add('datePicker')
  dateText=document.createElement('span')
  dateText.className='travelDate'
  dateText.setAttribute('aria-hidden','true')
  input.after(dateText)
  input.addEventListener('click',()=>{try{input.showPicker()}catch{}})
  input.addEventListener('input',updateTravelDate)
 }
 dateText.textContent=input.value?new Date(input.value+'T12:00').toLocaleDateString(lang?'en-GB':'ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'}):lang?'Choose date':'اختار التاريخ'
}
function applyExperience(){
 syncHomeHeader()
 updateTravelDate()
 document.body.dataset.surface=db.user?admin()?'admin':'driver':page
 document.body.dataset.page=page
 renderPrivate()
 labelTools()
 const banner=$('.stage')
 if(banner){
  let x
  banner.addEventListener('touchstart',e=>{x=e.touches[0]},{passive:true})
  banner.addEventListener('touchend',e=>{
   if(!x||e.target.closest('button,form,select,input'))return
   const dx=e.changedTouches[0].clientX-x.clientX
   if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-x.clientY)*2)switchCategory(dx<0?'nextShot':'backShot')
  },{passive:true})
 }
 const form=$('#reserve')
 if(form){
  const t=trip(chosen)
  const info=document.createElement('div')
  info.className='tripSummary'
  info.innerHTML='<small>'+date(t.start)+' · '+time(t.start)+'</small><strong>'+path(t)+'</strong><span>'+t.car+'</span>'
  form.prepend(info)
 }
 const driver=$('[data-surface=driver] .narrow')
 if(driver){
  const h=document.createElement('div')
  h.className='driverTitle'
  h.innerHTML='<small>لوحة السائق</small><strong>'+safe(db.user)+'</strong>'
  driver.prepend(h)
 }
 const brandEl=$('.stage .brand')
 if(brandEl)brandEl.setAttribute('aria-label','High Speed Transportation')
}

function syncHomeHeader(){
 document.querySelector('.stage > header')?.classList.toggle('scrolled',window.scrollY>8)
}
window.addEventListener('scroll',syncHomeHeader,{passive:true})
window.addEventListener('pageshow',syncHomeHeader)
