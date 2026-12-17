(function(){
  var f=document.getElementById('survey'),KEY='jtbd-survey-v1',qs=[].slice.call(document.querySelectorAll('.q'));
  function save(){var d={};[].forEach.call(f.elements,function(el){if(!el.name||el.type==='hidden')return;
    if(el.type==='radio'||el.type==='checkbox'){if(el.checked)(d[el.name]=d[el.name]||[]).push(el.value)}else if(el.value)d[el.name]=el.value});
    try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}progress()}
  function load(){var d;try{d=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){d={}}
    [].forEach.call(f.elements,function(el){var v=d[el.name];if(v==null)return;
      if(el.type==='radio'||el.type==='checkbox')el.checked=v.indexOf(el.value)>-1;else el.value=v})}
  function progress(){var done=qs.filter(function(q){return [].some.call(q.querySelectorAll('input,textarea'),function(el){return (el.type==='radio'||el.type==='checkbox')?el.checked:el.value.trim()})}).length;
    document.getElementById('prog').style.width=(100*done/qs.length)+'%'}
  // checkbox values are sent joined, so Netlify stores all ticks
  f.addEventListener('submit',function(){try{localStorage.removeItem(KEY)}catch(e){}});
  f.addEventListener('input',save);f.addEventListener('change',save);load();progress();
})();
