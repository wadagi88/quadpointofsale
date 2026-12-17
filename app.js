(function(){
  var f=document.getElementById('survey'),KEY='jtbd-survey-v1',STEP='jtbd-step',qs=[].slice.call(document.querySelectorAll('.q')),
      secs=[].slice.call(document.querySelectorAll('.sec')),dots=[].slice.call(document.querySelectorAll('.dot')),
      welcome=document.getElementById('welcome'),bar=document.querySelector('.bar'),cur=0;
  function base(n){return n.replace('[]','')}
  function collect(){var d={};[].forEach.call(f.elements,function(el){if(!el.name)return;var n=base(el.name);
    if(el.type==='checkbox'){if(el.checked)(d[n]=d[n]||[]).push(el.value)}
    else if(el.type==='radio'){if(el.checked)d[n]=el.value}
    else if(el.value)d[n]=el.value});return d}
  function rows(){[].forEach.call(document.querySelectorAll('.srow'),function(r){var c=r.querySelector('.pill input:checked');r.classList.toggle('rated',!!c&&c.value!=='N/A')})}
  function save(){rows();try{localStorage.setItem(KEY,JSON.stringify(collect()))}catch(e){}progress()}
  function load(){var d;try{d=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){d={}}
    [].forEach.call(f.elements,function(el){if(!el.name)return;var v=d[base(el.name)];if(v==null)return;
      if(el.type==='checkbox')el.checked=[].concat(v).indexOf(el.value)>-1;
      else if(el.type==='radio')el.checked=(v===el.value);else el.value=v});return Object.keys(d).length}
  function answered(q){return [].some.call(q.querySelectorAll('input,textarea'),function(el){return (el.type==='radio'||el.type==='checkbox')?el.checked:el.value.trim()})}
  var shown={};
  function progress(){var done=0;qs.forEach(function(q){var a=answered(q);q.classList.toggle('answered',a);if(a)done++});
    var pct=Math.round(100*done/qs.length);document.getElementById('prog').style.width=pct+'%';document.getElementById('pct').textContent=pct+'%';
    [25,50,75].forEach(function(m){if(pct>=m&&!shown[m]){shown[m]=1;if(m===50){toast('Halfway there! You are doing great 🙌');confetti(60)}}})}
  function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove('show')},2600)}
  function go(i){cur=Math.max(0,Math.min(secs.length-1,i));secs.forEach(function(s,k){s.hidden=k!==cur});
    dots.forEach(function(d,k){d.classList.toggle('on',k===cur);d.classList.toggle('done',k<cur)});
    try{localStorage.setItem(STEP,cur)}catch(e){}window.scrollTo({top:0,behavior:'smooth'})}
  function begin(step){welcome.hidden=true;f.hidden=false;bar.hidden=false;go(step||0)}
  document.getElementById('start').addEventListener('click',function(){confetti(120);begin(+(localStorage.getItem(STEP)||0))});
  secs.forEach(function(s){
    var n=s.querySelector('.next'),b=s.querySelector('.back');
    if(n)n.addEventListener('click',function(){var c=s.getAttribute('data-cheer');if(c)toast(c);confetti(50);go(cur+1)});
    if(b)b.addEventListener('click',function(){go(cur-1)});});
  dots.forEach(function(d,k){d.addEventListener('click',function(){if(k<=cur||d.classList.contains('done'))go(k)})});
  f.addEventListener('submit',function(ev){ev.preventDefault();
    var btn=document.getElementById('send'),st=document.getElementById('status');
    btn.disabled=true;btn.textContent='Sending…';
    fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(collect())})
      .then(function(r){if(!r.ok)throw new Error(r.status);try{localStorage.removeItem(KEY);localStorage.removeItem(STEP)}catch(e){}location.href='/thanks.html'})
      .catch(function(){btn.disabled=false;btn.textContent='Try again';st.textContent='Sorry, your answers could not be sent. They are saved on this device, so please try again.'})});
  f.addEventListener('input',save);f.addEventListener('change',save);
  if(load()){document.getElementById('start').textContent='Continue where you left off ✨'}
  rows();progress();setTimeout(function(){confetti(100)},350);
})();
