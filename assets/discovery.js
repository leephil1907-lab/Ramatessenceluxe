(() => {
  const $ = (s) => document.querySelector(s);
  const form = $('#finder-form');
  if (!form) return;
  let catalogue = [];
  const text = p => [p.name,p.brand,p.category,p.description,p.short_description,Array.isArray(p.notes)?p.notes.join(' '):p.notes].join(' ').toLowerCase();
  const money = p => REL.formatNaira(p.price_kobo,{minor:true});
  const card = p => `<article class="finder-card"><a href="product.html?slug=${encodeURIComponent(p.slug||p.id)}"><img src="${REL.escapeHtml(p.image_url||'assets/product-placeholder.svg')}" alt="${REL.escapeHtml((p.brand||'')+' '+p.name)}" loading="lazy"></a><div class="finder-card-body"><small>${REL.escapeHtml(p.brand||p.category||'Fragrance')}</small><h3><a href="product.html?slug=${encodeURIComponent(p.slug||p.id)}">${REL.escapeHtml(p.name)}</a></h3><p>${REL.escapeHtml(p.short_description||'Explore the full fragrance details.')}</p><strong>${money(p)}</strong><a class="btn btn-dark" href="product.html?slug=${encodeURIComponent(p.slug||p.id)}">View fragrance ↗</a></div></article>`;
  function render() {
    const family=$('#finder-family').value.toLowerCase();
    const occasion=$('#finder-occasion').value.toLowerCase();
    const gender=$('#finder-gender').value.toLowerCase();
    const budget=Number($('#finder-budget').value||0);
    const familyTerms=family.split(/\s+/).filter(Boolean);
    const occasionTerms=occasion.split(/\s+/).filter(Boolean);
    const matches=catalogue.filter(p=>{
      const hay=text(p);
      const price=Number(p.price_kobo||0)/100;
      const category=String(p.category||'').toLowerCase();
      const genderMatch=!gender||(gender==='men'?/^(men|mens|men's|male)$/.test(category):gender==='women'?/^(women|womens|women's|female)$/.test(category):/unisex/.test(category));return (!budget||price<=budget)&&genderMatch;
    }).map(p=>{
      const hay=text(p);
      let score=0;
      familyTerms.forEach(term=>{if(hay.includes(term))score+=3;});
      occasionTerms.forEach(term=>{if(hay.includes(term))score+=1;});
      if(p.featured)score+=1;
      if(p.new_arrival)score+=0.5;
      return {...p,_score:score};
    }).sort((a,b)=>b._score-a._score);
    const count=$('#finder-count');
    const root=$('#finder-results');
    count.textContent=`${matches.length} ${matches.length===1?'match':'matches'}`;
    root.innerHTML=matches.length?matches.slice(0,9).map(card).join(''):'<div class="finder-empty">No current products match every selected preference. Increase your budget or broaden the scent direction to see more of the live catalogue.</div>';
  }
  form.addEventListener('submit',e=>{e.preventDefault();render();});
  form.addEventListener('reset',()=>setTimeout(render,0));
  document.addEventListener('DOMContentLoaded',async()=>{
    try{
      await REL_LAYOUT.init();
      catalogue=(await REL.loadProducts()).filter(p=>p.active!==false);
      $('#finder-count').textContent=`${catalogue.length} products available`;
      if(!catalogue.length)$('#finder-results').innerHTML='<div class="finder-empty">The live catalogue is not available yet. Please return after the store database has loaded or contact us on WhatsApp for current availability.</div>';
      else render();
    }catch(error){
      $('#finder-count').textContent='Catalogue unavailable';
      $('#finder-results').innerHTML='<div class="finder-empty">The product catalogue could not be loaded. Please refresh or contact the store team.</div>';
    }
  });
})();