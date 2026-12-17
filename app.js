(function(){
  var f=document.getElementById('survey'),KEY='jtbd-survey-v1',qs=[].slice.call(document.querySelectorAll('.q'));
  function collect(){var d={};[].forEach.call(f.elements,function(el){if(!el.name)return;var n=el.name.replace('[]','');
    if(el.type==='checkbox'){if(el.checked)(d[n]=d[n]||[]).push(el.value)}
    else if(el.type==='radio'){if(el.checked)d[n]=el.value}
    else if(el.value)d[n]=el.value});return d}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(collect()))}catch(e){}progress()}
  function load(){var d;try{d=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){d={}}
    [].forEach.call(f.elements,function(el){var v=d[el.name.replace('[]','')];if(v==null)return;
      if(el.type==='checkbox')el.checked=[].concat(v).indexOf(el.value)>-1;
      else if(el.type==='radio')el.checked=(v===el.value);else el.value=v})}
  function progress(){var done=qs.filter(function(q){return [].some.call(q.querySelectorAll('input,textarea'),function(el){return (el.type==='radio'||el.type==='checkbox')?el.checked:el.value.trim()})}).length;
    document.getElementById('prog').style.width=(100*done/qs.length)+'%'}
  f.addEventListener('submit',function(ev){ev.preventDefault();
    var btn=document.getElementById('send'),st=document.getElementById('status');
    btn.disabled=true;btn.textContent='Sending…';
    fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(collect())})
      .then(function(r){if(!r.ok)throw new Error(r.status);try{localStorage.removeItem(KEY)}catch(e){}location.href='/thanks.html'})
      .catch(function(){btn.disabled=false;btn.textContent='Try again';st.textContent='Sorry, your answers could not be sent. They are saved on this device, so please try again.'})});
  f.addEventListener('input',save);f.addEventListener('change',save);load();progress();
})();
