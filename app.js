const $ = id => document.getElementById(id);
const history = [];
let timer = null, busy = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function clock(){ $('clock').textContent = new Date().toLocaleTimeString([], {hour12:false}); }
clock(); setInterval(clock, 1000);
function status(label, state='neutral') { $('feedStatus').textContent = label; $('feedStatus').dataset.state = state; }
function renderHistory(){
  $('historyBody').innerHTML = history.length ? history.map(x => `<tr><td>${esc(x.time)}</td><td>REAL</td><td>${esc(x.asset)}</td><td class="${x.side==='CALL'?'call':x.side==='PUT'?'put':''}">${x.side}</td><td>${x.score}/100</td><td>ANALYTICAL</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No signals recorded yet.</td></tr>';
}
function layer(id, value){ const el=$(id); el.textContent=value || 'WAITING'; el.className = value && value!=='NEUTRAL' && value!=='NONE' && value!=='WEAK' ? 'active' : 'pending'; }
function showWait(message){ $('signalEmpty').classList.remove('hidden'); $('signalResult').classList.add('hidden'); $('signalEmpty').querySelector('h3').textContent=message; }
function showSignal(result, data, asset){
  $('signalEmpty').classList.add('hidden'); $('signalResult').classList.remove('hidden');
  const side=result.side;
  $('signalTag').textContent=side==='WAIT'?'WAIT':side; $('signalTag').className='tag '+(side==='CALL'?'call':side==='PUT'?'put':'neutral');
  $('direction').textContent=side==='CALL'?'BUY / CALL':side==='PUT'?'SELL / PUT':'WAIT'; $('direction').className='direction '+(side==='CALL'?'call':side==='PUT'?'put':'');
  $('signalAsset').textContent=asset; $('signalTime').textContent=new Date(data.timestamp).toLocaleTimeString();
  $('entryPrice').textContent=Number(data.candles.at(-1).close).toPrecision(7); $('confidence').textContent=`${result.score}/100 confluence`;
  $('reasons').innerHTML=result.reasons.map(r=>`<li>${esc(r)}</li>`).join('');
  layer('structureLayer', result.layers.structure); layer('patternLayer', result.layers.pattern); layer('momentumLayer', result.layers.momentum); layer('scoreLayer', `${result.score}/100`);
  if(side!=='WAIT'){
    const key=`${asset}:${side}:${data.timestamp}`;
    if(history[0]?.key!==key){ history.unshift({key,time:new Date(data.timestamp).toLocaleTimeString(),asset,side,score:result.score}); history.splice(30); renderHistory(); }
  }
}
async function scan(){
  if(busy) return; busy=true;
  const asset=$('asset').value;
  if($('marketType').value==='otc'){
    status('OTC FEED NOT CONNECTED','bad'); $('engineState').textContent='OTC DISABLED'; showWait('OTC data source required'); busy=false; return;
  }
  try{
    status('CONNECTING TO LIVE FEED','pending'); $('engineState').textContent='SCANNING';
    const response=await fetch(`/api/market?symbol=${encodeURIComponent(asset)}`, {cache:'no-store'});
    const data=await response.json();
    if(!response.ok) throw new Error(data.message || 'Live feed unavailable');
    if(data.symbol && data.symbol.replace('/','').toUpperCase()!==asset.replace('/','').toUpperCase()) throw new Error('Feed symbol does not match selected asset.');
    const age=Date.now()-Number(data.timestamp);
    if(age< -5000 || age>15000) throw new Error('Feed data is stale or has an invalid timestamp.');
    const result=window.PriceActionEngine.analyze(data.candles);
    status('LIVE FEED CONNECTED','good'); $('engineState').textContent='ACTIVE'; showSignal(result,data,asset);
  }catch(err){
    status(err.message.includes('not configured')?'FEED NOT CONFIGURED':'FEED UNAVAILABLE','bad'); $('engineState').textContent='WAITING FOR DATA'; showWait(err.message); layer('structureLayer','WAITING'); layer('patternLayer','WAITING'); layer('momentumLayer','WAITING'); layer('scoreLayer','WAITING');
  }finally{ busy=false; }
}
function start(){ if(timer) clearInterval(timer); scan(); timer=setInterval(scan,5000); $('autoStatus').textContent='AUTO SCAN: ON · EVERY 5 SECONDS'; }
$('scanBtn').addEventListener('click',scan);
$('autoBtn').addEventListener('click',()=>{ if(timer){clearInterval(timer);timer=null;$('autoStatus').textContent='AUTO SCAN: OFF';$('autoBtn').textContent='START AUTO SCAN';}else{start();$('autoBtn').textContent='STOP AUTO SCAN';} });
$('marketType').addEventListener('change',()=>{ if($('marketType').value==='otc'){ if(timer){clearInterval(timer);timer=null;} status('OTC FEED NOT CONNECTED','bad');$('engineState').textContent='OTC DISABLED';showWait('OTC feed must be connected first'); } else if(!timer) start(); });
$('asset').addEventListener('change',()=>{ if(!timer) scan(); });
$('clearBtn').addEventListener('click',()=>{history.length=0;renderHistory();});
start(); $('autoBtn').textContent='STOP AUTO SCAN';
