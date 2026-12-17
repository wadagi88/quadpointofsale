// Tiny confetti burst, no libraries. window.confetti(n)
(function(){
  var c=document.getElementById('confetti');if(!c)return;var x=c.getContext('2d'),P=[],raf=null;
  var COLORS=['#1f6f5c','#2f6fb3','#8a5cc2','#e0a526','#c2456b','#36b37e','#ff7a59'];
  function size(){c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio}
  addEventListener('resize',size);size();
  function tick(){x.clearRect(0,0,c.width,c.height);var d=devicePixelRatio;
    P=P.filter(function(p){p.vy+=0.25*d;p.vx*=0.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;p.life--;
      x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.globalAlpha=Math.min(1,p.life/40);
      x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore();return p.life>0&&p.y<c.height+40});
    raf=P.length?requestAnimationFrame(tick):null}
  window.confetti=function(n){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    var d=devicePixelRatio;n=n||140;
    for(var i=0;i<n;i++){var side=i%2;P.push({x:side?c.width*0.85:c.width*0.15,y:c.height*0.75,
      vx:(side?-1:1)*(Math.random()*9+3)*d,vy:-(Math.random()*14+10)*d,w:(Math.random()*6+5)*d,h:(Math.random()*8+6)*d,
      r:Math.random()*6,vr:(Math.random()-.5)*0.3,c:COLORS[i%COLORS.length],life:140+Math.random()*60})}
    if(!raf)raf=requestAnimationFrame(tick)};
})();
