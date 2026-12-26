(()=>{
  const frame=document.getElementById('toolFrame');
  const tabs=[...document.querySelectorAll('.tab')];
  const sources={plist:document.getElementById('plistDocument'),tag:document.getElementById('tagDocument')};
  let active='';
  function openTool(name){
    if(active===name) return;
    active=name;
    tabs.forEach(t=>t.classList.toggle('active',t.dataset.page.startsWith(name)));
    const css=name==='plist'?'plist.css':'tag.css';
    const js=name==='plist'?'plist.js':'tag.js';
    const markup=sources[name].innerHTML;
    const doc='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="./"><link rel="stylesheet" href="'+css+'"></head><body>'+markup+'<script src="'+js+'"><\/script></body></html>';
    frame.title=(name==='plist'?'PLIST':'TAG')+' Editor';
    frame.srcdoc=doc;
  }
  tabs.forEach(tab=>tab.addEventListener('click',()=>openTool(tab.dataset.page.startsWith('tag')?'tag':'plist')));
  openTool('plist');
})();