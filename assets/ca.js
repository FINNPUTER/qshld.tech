// copy buttons for the official contract address
(function(){
  var done={en:'Copied',de:'Kopiert',es:'Copiado'};
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('[data-copy]'); if(!b) return;
    var v=b.getAttribute('data-copy'), old=b.textContent;
    function ok(){ b.textContent=done[(document.documentElement.lang||'en').slice(0,2)]||done.en; b.classList.add('ok'); setTimeout(function(){ b.textContent=old; b.classList.remove('ok'); },1600); }
    if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(v).then(ok,function(){}); }
    else { var t=document.createElement('textarea'); t.value=v; document.body.appendChild(t); t.select(); try{document.execCommand('copy'); ok();}catch(_){} t.remove(); }
  });
})();
