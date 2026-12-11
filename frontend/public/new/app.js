import { createIcons, icons } from './icons.js';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const fa = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
const digits = value => String(value ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
const number = value => Number(digits(value).replace(/[^\d.]/g, '')) || 0;
function renderIcons(){ createIcons({ icons }); }
function message(form, text, success = false){const el = $('.form-message', form); el.textContent = text; el.classList.toggle('success', success); el.hidden = false;}
async function api(url, body){
  const fallback = 'ارتباط با سامانه برقرار نشد. دوباره تلاش کنید.';
  let res;
  try {
    res = await fetch(url, {method:body ? 'POST' : 'GET', cache:'no-store', headers:{'Content-Type':'application/json'}, ...(body ? {body:JSON.stringify(body)} : {})});
  } catch { throw new Error(fallback); }
  const data = await res.json().catch(()=>null);
  if (!res.ok || data === null) throw new Error(data?.error || fallback);
  return data;
}
function fieldValues(form){return Object.fromEntries([...new FormData(form)].filter(([,v])=>typeof v==='string').map(([key,value])=>[key,$(`[name="${key}"]`,form)?.hasAttribute('data-number') ? number(value) : value.trim()]));}
$$('[data-digits]').forEach(input=>input.addEventListener('input',()=>{input.value=digits(input.value).replace(/\D/g,'');}));
$$('[data-number]').forEach(input=>{input.addEventListener('input',()=>{const caret=input.selectionStart;const original=input.value;const count=digits(original.slice(0,caret)).replace(/[^\d.]/g,'').length;const raw=digits(original).replace(/[^\d.]/g,'').replace(/(\..*)\./g,'$1');const [whole,fraction]=raw.split('.');input.value=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction!==undefined?'.'+fraction:'');let pos=0,seen=0;while(pos<input.value.length&&seen<count){if(/[\d.]/.test(input.value[pos]))seen++;pos++;}input.setSelectionRange(pos,pos);});});
const menu = $('#mobileNav'); const menuToggle = $('#menuToggle');
function setMenu(open){menu.hidden=!open;menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'بستن منو':'باز کردن منو');}
function closeMenu(){setMenu(false);}
menuToggle.addEventListener('click',()=>setMenu(menu.hidden));
menu.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){closeMenu();menuToggle.focus();}});
matchMedia('(min-width: 901px)').addEventListener('change',closeMenu);
document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!menuToggle.contains(e.target))closeMenu();});
const titles={home:'خرید برق برای کسب‌وکار شما',calculator:'محاسبه صرفه‌جویی',services:'خدمات انرژی',about:'درباره ما',license:'مجوز و اعتبار',regulations:'قوانین و مقررات',contact:'مشاوره و ارتباط',solar:'نیروگاه خورشیدی'};
function route(focus = false){
  const hash = location.hash.slice(1).split('?')[0];
  if (['services', 'license', 'regulations'].includes(hash)) {
    location.replace(`./index.html#${hash}`);
    return;
  }
  if (hash === 'main') { $('#main').focus(); return; }
  const name = Object.hasOwn(titles, hash) ? hash : 'home';
  $$('.view').forEach(el => { el.hidden = el.id !== `view-${name}`; });
  $$('.desktop-nav a, .mobile-nav a').forEach(el => {
    const active = el.hash === `#${name}`;
    el.classList.toggle('active', active);
    if (active) el.setAttribute('aria-current','page');
    else el.removeAttribute('aria-current');
  });
  document.title = `سافبا | ${titles[name]}`;
  closeMenu();
  if (hash === 'estimate') $('#estimate').scrollIntoView();
  else {
    window.scrollTo({top:0,behavior:'instant'});
    if (focus) $('#main').focus({preventScroll:true});
  }
  if (name === 'license') loadLicense();
  if (name === 'regulations') loadRegulations();
}
window.addEventListener('hashchange',()=>route(true));
api('/api/auth/me').then(data=>{if(data.authenticated)$('#accountName').textContent=data.user.fullName;}).catch(()=>{});
let lastCalculation=null;
async function getEstimate(values){
  if (![values.consumptionKwh,values.currentTotalRial].every(n=>Number.isFinite(n)&&n>0)) {
    throw new Error('مصرف ماهانه و بهای انرژی باید بزرگ‌تر از صفر باشند.');
  }
  const result = await api('/api/calculate',values);
  if (!Number.isFinite(result.marketCost)||result.marketCost<=0||!Number.isFinite(result.saving)) {
    throw new Error('برآورد هزینه در دسترس نیست. با کارشناسان تماس بگیرید.');
  }
  return result;
}

const quick = $('#quickEstimate');
const quickResult = $('.quick-result', quick);
quick.addEventListener('input',()=>{
  quickResult.hidden = true;
  $('.form-message', quick).hidden = true;
});
quick.addEventListener('submit',async e=>{
  e.preventDefault();
  const button = $('button',quick);
  const originalLabel = button.lastChild.textContent;
  const values = fieldValues(quick);
  quickResult.hidden = true;
  $('.form-message',quick).hidden = true;
  button.disabled = true;
  button.lastChild.textContent = 'در حال مقایسه…';
  const inputs = $$('input',quick);
  inputs.forEach(input=>{input.readOnly=true;});
  try {
    const result = await getEstimate(values);
    $('#quickLabel').textContent = 'تفاوت برآوردی بهای انرژی ماهانه';
    $('#quickValue').textContent = result.saving === 0 ? 'بدون اختلاف' : `${fa.format(Math.abs(result.saving))} ریال ${result.saving>0?'کمتر':'بیشتر'}`;
    quickResult.hidden = false;
    $('a',quickResult).onclick = ()=>{
      const detailed = $('#calculatorForm');
      detailed.reset();
      $('#calcMessage').hidden = true;
      for (const field of ['consumptionKwh','currentTotalRial']) {
        const target = detailed.elements[field];
        target.value = quick.elements[field].value;
      }
      lastCalculation = {values,result};
      renderResult(result);
    };
  } catch (error) {
    message(quick,error.message);
  } finally {
    inputs.forEach(input=>{input.readOnly=false;});
    button.disabled = false;
    button.lastChild.textContent = originalLabel;
  }
});
const calculator = $('#calculatorForm');
function clearResult(){
  lastCalculation = null;
  $('#resultContent').hidden = true;
  $('#emptyResult').hidden = false;
  $('#calcMessage').hidden = true;
}
calculator.addEventListener('input',clearResult);
calculator.addEventListener('submit',async e=>{
  e.preventDefault();
  const button = $('[type=submit]',calculator);
  const values = fieldValues(calculator);
  const split = values.peakKwh + values.midKwh + values.lowKwh;
  clearResult();
  if (split>0 && Math.abs(split-values.consumptionKwh)>.1) {
    return message(calculator,'مجموع مصرف اوج، میان‌باری و کم‌باری باید با مصرف ماهانه برابر باشد.');
  }
  const visibleValues = JSON.stringify(values);
  button.disabled = true;
  try {
    const result = await getEstimate(values);
    if (JSON.stringify(fieldValues(calculator)) !== visibleValues) return;
    lastCalculation = {values,result};
    renderResult(result);
    if (innerWidth<700 && location.hash==='#calculator') $('#resultPanel').scrollIntoView({block:'start'});
  } catch (error) {
    message(calculator,error.message);
  } finally { button.disabled = false; }
});

function renderResult(r){
  const el = $('#resultContent');
  const direction = r.saving > 0 ? 'کمتر' : r.saving < 0 ? 'بیشتر' : '';
  $('#emptyResult').hidden = true;
  el.hidden = false;
  el.innerHTML = `
    <span class="saving-label">تفاوت برآوردی بهای انرژی ماهانه</span>
    <strong class="saving-amount"></strong>
    <p class="result-summary"></p>
    <div class="result-rows"></div>
    <p class="result-disclaimer">این ارقام فقط بهای انرژی را مقایسه می‌کنند، نه مبلغ کل قبض. برآورد سالانه بر فرض مصرف و نرخ ثابت است. مبلغ نهایی به بررسی قبض و شرایط قرارداد بستگی دارد.</p>
    <a class="button green" href="#contact">درخواست بررسی این برآورد</a>`;
  $('.saving-amount',el).textContent = direction ? `${fa.format(Math.abs(r.saving))} ریال ${direction}` : 'بدون اختلاف';
  $('.result-summary',el).textContent = direction ? `حدود ${fa.format(Math.abs(r.savingPercent))}٪ ${direction} از هزینه فعلی انرژی` : 'هزینه فعلی و برآورد خرید یکسان‌اند.';
  const rows = $('.result-rows',el);
  const largest = Math.max(r.currentCost,r.marketCost);
  for (const [label,value,barClass] of [
    ['بهای انرژی فعلی',r.currentCost,''],
    ['برآورد خرید از گیتی‌فاز',r.marketCost,'market'],
    ['تفاوت برآوردی سالانه',Math.abs(r.saving*12),null],
  ]) {
    const row = document.createElement('div');
    row.className = 'comparison-row';
    const head = document.createElement('div');
    head.className = 'result-row';
    const title = document.createElement('span');
    title.textContent = label;
    const amount = document.createElement('strong');
    amount.textContent = `${fa.format(value)} ریال${barClass === null && direction ? ' '+direction : ''}`;
    head.append(title,amount);
    row.append(head);
    if (barClass !== null) {
      const bar = document.createElement('span');
      bar.className = `cost-bar ${barClass}`;
      bar.style.inlineSize = `${100*value/largest}%`;
      bar.setAttribute('aria-hidden','true');
      row.append(bar);
    }
    rows.append(row);
  }
  $('a',el).addEventListener('click',()=>{
    const form = $('#contactForm');
    for (const [key,value] of Object.entries(lastCalculation.values)) {
      const input = form.elements.namedItem(key);
      if (input && value) input.value = value;
    }
    form.elements.note.value = 'درخواست بررسی برآورد ماشین‌حساب سافبا';
  });
}
async function fileData(file){if(!file?.size)return null;if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))throw new Error('فقط تصویر JPG، PNG، WebP یا فایل PDF قابل بارگذاری است.');if(file.size>10*1024*1024)throw new Error('حجم فایل نباید بیشتر از ۱۰ مگابایت باشد.');return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('خواندن فایل ممکن نشد.'));reader.readAsDataURL(file);});}
['contact','solar'].forEach(source=>{$(`#${source}Form`).addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,button=$('[type=submit]',form);button.disabled=true;try{const values=fieldValues(form);if(!/^09\d{9}$/.test(values.phone))throw new Error('شماره همراه ۱۱ رقمی را با ۰۹ وارد کنید.');const file=form.elements.billFile?.files[0];const data={...values,source,billImageDataUrl:await fileData(file)};if(source==='contact'&&(!values.consumptionKwh||!values.demandKw))throw new Error('مصرف ماهانه و قدرت قراردادی را وارد کنید.');const response=await api('/api/consultations',data);message(form,`درخواست شما با شماره پیگیری ${fa.format(response.id)} ثبت شد. کارشناسان برای بررسی با شما تماس می‌گیرند.`,true);form.reset();}catch(err){message(form,err.message);}finally{button.disabled=false;}});});
async function loadLicense(){try{const settings=await api('/api/settings');$('#licenseDescription').textContent=settings.licenseDescription||'اطلاعات مجوز به‌زودی منتشر می‌شود.';const container=$('#licenseContent');container.replaceChildren();if(settings.licenseImagePath&&/^\/uploads\//.test(settings.licenseImagePath)){const link=document.createElement('a');link.href=settings.licenseImagePath;link.target='_blank';link.rel='noopener';const image=document.createElement('img');image.src=settings.licenseImagePath;image.alt='پروانه رسمی خرده‌فروشی برق شرکت گیتی‌فاز';link.append(image);container.append(link);}else container.textContent='تصویر مجوز در حال حاضر منتشر نشده است.';}catch{$('#licenseDescription').textContent='دریافت اطلاعات مجوز ممکن نشد. لطفاً دوباره تلاش کنید.';}}
async function loadRegulations(){const root=$('#regulationsList');root.textContent='در حال دریافت اسناد…';try{const docs=await api('/api/regulations');root.replaceChildren();if(!docs.length){root.innerHTML='<p class="empty-state">هنوز سندی منتشر نشده است.</p>';return;}docs.forEach(doc=>{const article=document.createElement('article');article.className='document';const title=document.createElement('h2');title.textContent=doc.title;const text=document.createElement('p');text.textContent=doc.description;const time=document.createElement('time');time.dateTime=doc.createdAt;time.textContent='انتشار: '+new Date(doc.createdAt).toLocaleString('fa-IR');const download=document.createElement('a');download.className='button outline';download.href=`/api/regulations/${Number(doc.id)}/download`;download.textContent='دانلود فایل';article.append(title,text,time,download);root.append(article);});}catch{root.replaceChildren();const msg=document.createElement('p');msg.textContent='دریافت اسناد انجام نشد.';const retry=document.createElement('button');retry.className='button outline';retry.textContent='تلاش دوباره';retry.addEventListener('click',loadRegulations);root.append(msg,retry);}}
const chat=$('#chatDialog'),chatInput=$('#chatInput'),messages=$('#chatMessages');let chatSession=null;let chatBusy=false;
function scrollChat(){requestAnimationFrame(()=>messages.scrollTo({top:messages.scrollHeight,behavior:'smooth'}));}
function bubble(text,role){const p=document.createElement('p');p.className=`bubble ${role}`;p.textContent=text;messages.append(p);scrollChat();}
$('#chatLauncher').addEventListener('click',()=>{if(!chat.open){chat.show();history.pushState({safbaChat:true},'');}chatInput.focus();});
function closeChat(){chat.close();if(history.state?.safbaChat)history.back();}
$('#chatClose').addEventListener('click',closeChat);window.addEventListener('popstate',()=>{if(chat.open)chat.close();});chat.addEventListener('cancel',e=>{e.preventDefault();closeChat();});
window.visualViewport?.addEventListener('resize',()=>{const viewport=window.visualViewport;if(!chat.open)return;const bottom=Math.max(0,innerHeight-viewport.height-viewport.offsetTop);chat.style.bottom=(bottom>100?bottom+12:75)+'px';chat.style.maxHeight=Math.max(180,viewport.height-35)+'px';scrollChat();});
$('#chatForm').addEventListener('submit',async e=>{e.preventDefault();if(chatBusy)return;let value=chatInput.value.trim();if(!value)return;if(!chatSession){value=digits(value).replace(/\D/g,'');if(!/^09\d{9}$/.test(value)){bubble('شماره همراه ۱۱ رقمی را با ۰۹ وارد کنید.','bot');return;}}chatBusy=true;const button=$('button',e.currentTarget);button.disabled=true;try{if(!chatSession){const data=await api('/api/chat/start',{phone:value});chatSession=data.sessionId;bubble(data.message,'bot');chatInput.type='text';chatInput.inputMode='text';chatInput.removeAttribute('maxlength');chatInput.placeholder='سؤال خود را بنویسید…';}else{bubble(value,'user');chatInput.value='';const data=await api('/api/chat/message',{sessionId:chatSession,message:value});bubble(data.answer,'bot');}chatInput.value='';}catch(err){bubble(err.message,'bot');}finally{chatBusy=false;button.disabled=false;scrollChat();}});
renderIcons();route();
