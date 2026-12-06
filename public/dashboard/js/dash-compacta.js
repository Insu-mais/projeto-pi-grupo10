// Ajusta a área útil sem cortar conteúdo; em telas muito pequenas, mantém acesso por rolagem.
(()=>{
 const main=document.querySelector('.dash-fit'), content=main?.querySelector('.dash-fit-content');
 if(!main||!content)return;
 window.InsuPaginar=function(container,items,perPage=4){
  if(!container||items.length<=perPage)return;
  const old=container.parentElement.querySelector(':scope > .compact-pages');if(old)old.remove();
  const controls=document.createElement('div');controls.className='compact-pages';
  const prev=document.createElement('button'),next=document.createElement('button'),label=document.createElement('span');
  prev.type=next.type='button';prev.textContent='Anterior';next.textContent='Próximo';label.setAttribute('aria-live','polite');
  controls.append(prev,label,next);container.after(controls);
  let page=0;const pages=Math.ceil(items.length/perPage);
  function render(){items.forEach((item,i)=>{item.hidden=i<page*perPage||i>=(page+1)*perPage;});label.textContent=`${page+1} / ${pages} · ${items.length} registros`;prev.disabled=page===0;next.disabled=page===pages-1;schedule();}
  prev.onclick=()=>{if(page>0){page--;render();}};next.onclick=()=>{if(page<pages-1){page++;render();}};render();
 };
 // A Visão Geral limpa usa layout responsivo em escala natural, sem comprimir texto.
 if(main.classList.contains('dash-clean'))return;
 let pending=false;
 function ajustar(){
  pending=false;
  if(innerWidth<=900){content.style.zoom='1';return;}
  const available=main.clientHeight-parseFloat(getComputedStyle(main).paddingTop)-parseFloat(getComputedStyle(main).paddingBottom);
  if(available<=0)return;
  // Mede o conteúdo em escala normal, depois reduz somente o necessário.
  content.style.zoom='1';
  const height=content.getBoundingClientRect().height;
  if(height>available){let scale=Math.max(.76,Math.min(1,(available-3)/height));content.style.zoom=String(scale);}
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(ajustar);}}
 addEventListener('resize',schedule);addEventListener('load',schedule);
 new MutationObserver(schedule).observe(content,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','open']});
 schedule();
})();
