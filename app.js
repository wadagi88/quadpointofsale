(function(){
  var f=document.getElementById('survey'),KEY='jtbd-survey-v3',STEP='jtbd-step',REC='jtbd-rec',SES='jtbd-session',
      qs=[].slice.call(document.querySelectorAll('.q')),secs=[].slice.call(document.querySelectorAll('.sec')),
      dots=[].slice.call(document.querySelectorAll('.dot')),welcome=document.getElementById('welcome'),
      area=document.getElementById('qs'),bar=document.querySelector('.bar'),il=document.getElementById('interlude'),cur=0,started=false;
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}
  function session(){var s=ls(SES);if(!s){s=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));ls(SES,s)}return s}
  function base(n){return n.replace('[]','')}
  function collect(){var d={};[].forEach.call(f.elements,function(el){if(!el.name)return;var n=base(el.name);
    if(el.type==='checkbox'){if(el.checked)(d[n]=d[n]||[]).push(el.value)}
    else if(el.type==='radio'){if(el.checked)d[n]=el.value}
    else if(el.value)d[n]=el.value});return d}
  function load(){var d;try{d=JSON.parse(ls(KEY)||'{}')}catch(e){d={}}
    [].forEach.call(f.elements,function(el){if(!el.name)return;var v=d[base(el.name)];if(v==null)return;
      if(el.type==='checkbox')el.checked=[].concat(v).indexOf(el.value)>-1;
      else if(el.type==='radio')el.checked=(v===el.value);else el.value=v});return Object.keys(d).length}
  function rows(){[].forEach.call(document.querySelectorAll('.srow'),function(r){var c=r.querySelector('.pill input:checked');r.classList.toggle('rated',!!c&&c.value!=='N/A')})}

  // ---- saving to the server as people go ----
  var timer=null,chain=Promise.resolve(),pending=0;
  function status(t,cls){[].forEach.call(document.querySelectorAll('.saved-note'),function(n){n.className='meta saved-note '+(cls||'');n.querySelector('.savetxt').textContent=t})}
  function send(opts){status('Saving…','saving');
    var payload=JSON.stringify({answers:collect(),session:session(),recordId:ls(REC)||'',part:cur+1,final:!!opts.final});
    return fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},body:payload,keepalive:!!opts.keepalive})
      .then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok)throw new Error(j.error||('Error '+r.status));return j})})
      .then(function(j){if(j.recordId)ls(REC,j.recordId);status('All answers saved','ok');return j})}
  // Saves run one after another, never at the same time, so each person keeps a single row.
  function sync(opts){opts=opts||{};clearTimeout(timer);
    if(!opts.final&&pending>1)return chain;            // a save is already queued; it will send the latest answers
    pending++;
    var p=chain.then(function(){return send(opts)});
    chain=p.catch(function(err){console.error('Save failed:',err.message);window.lastSaveError=err.message;status('Saved on this device. We will keep trying.','err')})
      .then(function(){pending--});
    return opts.final?p:chain}
  function schedule(ms){clearTimeout(timer);timer=setTimeout(sync,ms||1800)}
  function save(){ls(KEY,JSON.stringify(collect()));rows();progress();if(started)schedule()}
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden'&&started)sync({keepalive:true})});

  // ---- progress and cheering ----
  var shown={};
  function answered(q){return [].some.call(q.querySelectorAll('input,textarea'),function(el){return (el.type==='radio'||el.type==='checkbox')?el.checked:el.value.trim()})}
  function progress(){var done=0;qs.forEach(function(q){var a=answered(q);q.classList.toggle('answered',a);if(a)done++});
    var pct=Math.round(100*done/qs.length);document.getElementById('prog').style.width=pct+'%';document.getElementById('pct').textContent=pct+'%';
    if(pct>=50&&!shown[50]&&started){shown[50]=1;toast('Halfway there! You are doing great 🙌');confetti(60)}}
  function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove('show')},2600)}

  // ---- moving between parts ----
  function go(i,dir){cur=Math.max(0,Math.min(secs.length-1,i));
    secs.forEach(function(s,k){s.hidden=k!==cur;s.classList.remove('in-right','in-left');if(k===cur)s.classList.add(dir<0?'in-left':'in-right')});
    dots.forEach(function(d,k){d.classList.toggle('on',k===cur);d.classList.toggle('done',k<cur)});
    ls(STEP,String(cur));window.scrollTo({top:0})}
  function interlude(from,next){var s=secs[from];
    document.getElementById('il-emo').textContent='🎉';
    document.getElementById('il-kicker').textContent='Part '+(from+1)+' of '+secs.length+' complete';
    document.getElementById('il-title').textContent=s.getAttribute('data-cheer')||'Nice work!';
    var n=secs[next];document.getElementById('il-text').textContent='Up next: '+n.querySelector('h2').textContent+'. '+n.querySelector('.lead').textContent;
    document.getElementById('il-dots').innerHTML=secs.map(function(_,k){return '<span class="'+(k<=from?'done':'')+'"></span>'}).join('');
    il.hidden=false;requestAnimationFrame(function(){il.classList.add('show')});confetti(160);
    document.getElementById('il-go').onclick=function(){il.classList.remove('show');setTimeout(function(){il.hidden=true;go(next,1)},350)}}
  function begin(step){started=true;welcome.classList.add('leaving');
    setTimeout(function(){welcome.hidden=true;area.hidden=false;bar.hidden=false;go(step||0,1)},300)}


  // Every question must be answered unless it is marked optional. Text boxes for "other", "detail" and "why" stay optional.
  function unanswered(sec){var bad=[];
    [].forEach.call(sec.querySelectorAll('.q:not(.optional)'),function(q){var ok;
      var rowsEls=q.querySelectorAll('.srow');
      if(rowsEls.length){ok=true;[].forEach.call(rowsEls,function(r){var c=!!r.querySelector('.pill input:checked');r.classList.toggle('missing',!c);if(!c)ok=false})}
      else if(q.querySelector('textarea')){ok=!!q.querySelector('textarea').value.trim()}
      else ok=!!q.querySelector('.opts input:checked');
      q.classList.toggle('missing',!ok);if(!ok)bad.push(q)});
    return bad}
  function checkPart(sec){var bad=unanswered(sec);if(!bad.length)return true;
    bad[0].scrollIntoView({behavior:'smooth',block:'center'});
    toast(bad.length===1?'One question still needs an answer 🙏':bad.length+' questions still need an answer 🙏');return false}
  f.addEventListener('change',function(ev){var q=ev.target.closest&&ev.target.closest('.q.missing');if(q)unanswered(q.closest('.sec'))});
  f.addEventListener('input',function(ev){var q=ev.target.closest&&ev.target.closest('.q.missing');if(q)unanswered(q.closest('.sec'))});
  var town=document.getElementById('town');
  document.getElementById('start').addEventListener('click',function(){
    if(!town.value.trim()){town.focus();town.parentNode.classList.remove('shake');void town.offsetWidth;town.parentNode.classList.add('shake');toast('Tell us your town to begin 📍');return}
    confetti(120);begin(+(ls(STEP)||0));save();sync()});
  secs.forEach(function(s,i){var n=s.querySelector('.next'),b=s.querySelector('.back');
    if(n)n.addEventListener('click',function(){if(!checkPart(s))return;sync();interlude(i,i+1)});
    if(b)b.addEventListener('click',function(){go(cur-1,-1)})});
  dots.forEach(function(d,k){d.addEventListener('click',function(){if(k<cur)go(k,-1)})});
  f.addEventListener('submit',function(ev){ev.preventDefault();if(!checkPart(secs[cur]))return;
    var btn=document.getElementById('send'),st=document.getElementById('status');btn.disabled=true;btn.textContent='Sending…';
    sync({final:true}).then(function(){ls(KEY,null);ls(STEP,null);ls(REC,null);ls(SES,null);location.href='/thanks.html'})
      .catch(function(){btn.disabled=false;btn.textContent='Try again';st.textContent='Sorry, we could not send your answers. They are saved on this device, so please try again. ('+(window.lastSaveError||'')+')'})});
  f.addEventListener('input',save);f.addEventListener('change',save);
  ls('jtbd-survey-v2',null);
  if(load()){document.getElementById('start').textContent='Continue where you left off ✨'}
  rows();progress();setTimeout(function(){confetti(100)},350);
})();
