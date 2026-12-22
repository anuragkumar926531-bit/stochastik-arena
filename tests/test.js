const {JSDOM}=require("jsdom"); const fs=require("fs");
const file=process.argv[2]||require("path").join(__dirname,"..","index.html"), html=fs.readFileSync(file,"utf8");
const now=Date.now(); let seed=7; const rnd=()=>{ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; };
const randn=()=>{ let u=0; while(!u) u=rnd(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rnd()); };
function path(n,dtYears,sig,S0){ const out=[S0]; for(let i=1;i<n;i++) out.push(out[i-1]*Math.exp(sig*Math.sqrt(dtYears)*randn()-0.5*sig*sig*dtYears)); return out; }
const S0=85000;
const m1=path(2000,1/525600,0.5,S0), h1=path(1000,1/8760,0.5,S0), spot=m1[m1.length-1];
const dStart=Date.UTC(2019,0,1), nDays=Math.floor((now-dStart)/864e5); const d1=[]; { let S=4000, v=0.6; for(let i=0;i<nDays;i++){ v=Math.max(0.25,Math.min(1.5,v+0.05*randn()-0.02*(v-0.6))); S*=Math.exp(v/Math.sqrt(365)*randn()); d1.push(S); } }
const Phi=x=>{ const t=1/(1+0.2316419*Math.abs(x)), d=0.3989423*Math.exp(-x*x/2), p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274)))); return x>0?1-p:p; };
const MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
function book(){ const res=[], exps=[]; let t=Date.UTC(new Date(now).getUTCFullYear(),new Date(now).getUTCMonth(),new Date(now).getUTCDate(),8); while(exps.length<8){ if(t>now+3600000) exps.push(t); t+=864e5; }
  for(const T of exps){ const d=new Date(T), tau=(T-now)/(365*864e5), F=spot*1.0003; for(let K=60000;K<=110000;K+=1000) for(const cp of ["C","P"]){
    const iv=0.45+0.3*Math.log(K/F)**2, s=iv*Math.sqrt(tau), d1=(Math.log(F/K)+s*s/2)/s, c=F*Phi(d1)-K*Phi(d1-s), px=cp==="C"?c:c-(F-K), btc=Math.max(px,0)/spot;
    const sp=Math.max(0.0001,btc*0.04);
    res.push({instrument_name:`BTC-${d.getUTCDate()}${MON[d.getUTCMonth()]}${String(d.getUTCFullYear()).slice(2)}-${K}-${cp}`,bid_price:btc-sp>0.0001?+(btc-sp).toFixed(4):null,ask_price:+(btc+sp).toFixed(4),mark_price:btc,mark_iv:iv*100,underlying_price:F,estimated_delivery_price:spot,open_interest:10}); } }
  return {result:res}; }
const kl=(arr,stepMs,end)=>arr.map((c,i)=>[end-(arr.length-1-i)*stepMs,c,c,c,c,"12.3",0,"0",0,500+Math.floor(rnd()*100)].map((v,j)=>j===8?v:j===0?v:String(v))).map(k=>{ k[8]=+k[8]; k[0]=+k[0]; return k; });
const m1k=kl(m1,60000,Math.floor(now/60000)*60000-60000), h1k=kl(h1,3600000,Math.floor(now/3600000)*3600000-3600000), d1k=d1.map((c,i)=>[dStart+i*864e5,String(c),String(c),String(c),String(c),"1",0,"0",0,1000]);
const dvolAll=[]; for(let i=0;i<nDays;i++){ const t=dStart+i*864e5; if(t<Date.UTC(2021,2,24)) continue; let s=0,n=0; for(let j=Math.max(1,i-30);j<=i;j++){ const r=Math.log(d1[j]/d1[j-1]); s+=r*r; n++; } dvolAll.push([t,0,0,0,100*Math.sqrt(s/n*365)*1.12+3]); }
let calls={};
// a journal line whose expiry has passed, to test settlement: short 83k put sold at $500 → P&L = 500 − max(83000 − S_T, 0) − delivery fee
const PAST_EXP=(()=>{ const d=new Date(now); let t=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),8); if(t>now-10*60000) t-=864e5; return t; })();
const JLINE={id:`shadow|${PAST_EXP}|1`,kind:"shadow",ts:PAST_EXP-864e5,exp:PAST_EXP,K:83000,cp:"P",dir:-1,cost:500,bid:510,ask:560,F:84000,E:400,ev:100,se:40,lcb:-50,pp:0.8,agree:1,method:"bh",zStar:3.5,nScan:300,settle:null,settleSrc:"",pnl:null};
async function fakeFetch(url){ url=String(url); const key=url.replace(/\?.*/,""); calls[key]=(calls[key]||0)+1; const q=Object.fromEntries(new URL(url).searchParams);
  let body;
  if(url.includes("get_book_summary_by_currency")) body=book();
  else if(url.includes("get_delivery_prices")) body={result:{records_total:1,data:[{date:new Date(PAST_EXP).toISOString().slice(0,10),delivery_price:spot}]}};
  else if(url.includes("get_volatility_index_data")){ const st=+q.start_timestamp, en=+q.end_timestamp; const rows=dvolAll.filter(r=>r[0]>=st&&r[0]<=en); const page=rows.slice(-1000); body={result:{data:page,continuation:rows.length>1000?page[0][0]-1:null}}; }
  else if(url.includes("klines")){ const iv=q.interval, lim=+q.limit||500; let src=iv==="1m"?m1k:iv==="1h"?h1k:d1k;
    if(q.startTime&&iv==="1d") src=src.filter(k=>k[0]>=+q.startTime).slice(0,lim); else if(q.startTime) src=src.filter(k=>k[0]>=+q.startTime).slice(0,lim);
    else if(q.endTime) src=src.filter(k=>k[0]<=+q.endTime).slice(-lim); else src=src.slice(-lim); body=src; }
  else throw new Error("blocked "+url);
  return {ok:true,status:200,json:async()=>body}; }
class FakeWS{ constructor(u){ this.url=u; setTimeout(()=>{ this.onopen&&this.onopen(); this.iv=setInterval(()=>{ this.onmessage&&this.onmessage({data:JSON.stringify({p:String(spot*(1+0.0002*randn())),T:Date.now(),q:"0.01"})}); },200); },50); } send(){} close(){ clearInterval(this.iv); } }
const errs=[];
const dom=new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,url:"https://localhost/",beforeParse(w){ w.fetch=fakeFetch; w.localStorage.setItem("stoch-journal-v1",JSON.stringify([JLINE])); w.WebSocket=FakeWS; w.matchMedia=()=>({matches:false,addEventListener(){}}); w.HTMLCanvasElement.prototype.getContext=()=>null;
  w.addEventListener("error",e=>errs.push("ERR "+(e.error&&e.error.stack||e.message))); w.console.error=(...a)=>errs.push("console.error "+a.join(" ")); }});
const w=dom.window, $=id=>w.document.getElementById(id), sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  await sleep(2500);
  console.log("phase/question:", ($("question")||{}).textContent.slice(0,120));
  w.document.querySelector('[data-tab="desk"]').click(); await sleep(4000);
  const T=id=>$(id).textContent.replace(/\s+/g," ").trim();
  console.log("volSrc:",$("dVolSrc").value,"| volInfo:",T("dVolInfo"));
  console.log("exps:",T("dExps").slice(0,300));
  console.log("chain:",T("dChain").slice(0,400));
  await sleep(16000);
  console.log("BEST:",T("dBest").slice(0,1500));
  console.log("FOOT:",T("dBestFoot").slice(0,500));
  console.log("MT FOOT:",T("dBestFoot").slice(0,260));
  console.log("QP:",T("dQNote"),"|",T("dQStat"));
  console.log("JOURNAL:",T("jOut").slice(0,520)); const J=JSON.parse(w.localStorage.getItem("stoch-journal-v1")); const L0=J.find(r=>r.id===JLINE.id);
  console.log("journal lines:",J.length,"kinds:",[...new Set(J.map(r=>r.kind))].join("/"),"| settled test line:",L0.settle,L0.settleSrc,"pnl",L0.pnl,"expected",(500-Math.max(83000-spot,0)-(new Date(PAST_EXP).getUTCDay()===5?Math.min(0.00015*spot,0.125*Math.max(83000-spot,0)):0)).toFixed(4));
  for(const m of ["holm","bonf","by"]){ $("dMT").value=m; $("dMT").dispatchEvent(new w.Event("change")); await sleep(9000); console.log("MT",m,":",T("dBestFoot").match(/at α = 0\.05: [^,]*, critical value z\* = [0-9.]+/)?.[0]); }
  $("dMT").value="bh"; $("dMT").dispatchEvent(new w.Event("change"));
  $("jExport").click(); console.log("CSV head:",$("jCsv").value.split("\n").slice(0,2).join(" || ").slice(0,300));
  console.log("ticket:",T("tkMkt"),"|",T("tkBE"),"|",T("tkFair"));
  console.log("meterX:",T("dMeterX").slice(0,300));
  // sell flow + close
  $("tkAmt").value="200"; $("tkAmt").dispatchEvent(new w.Event("input")); $("tkBuy").click(); await sleep(1500); console.log("pos:",T("dPos").slice(0,300));
  // switch to sim model
  $("dVolSrc").value="model"; $("dVolSrc").dispatchEvent(new w.Event("change")); await sleep(17000); console.log("SIM BEST:",T("dBest").slice(0,600)); console.log("SIM FOOT:",T("dBestFoot").slice(0,300));
  // research
  w.document.querySelector('[data-tab="research"]').click(); $("rsRun").click(); await sleep(12000);
  console.log("RESEARCH:",T("rsOut").slice(0,2500));
  console.log("calls:",calls);
  console.log("ERRORS:",errs.length?errs.join("\n"):"none");
  process.exit(0);
})();
