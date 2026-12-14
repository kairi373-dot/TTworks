const button=document.querySelector(".menu-button"),nav=document.querySelector(".nav");button?.addEventListener("click",()=>{const open=nav.classList.toggle("open");button.setAttribute("aria-expanded",String(open))});nav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{nav.classList.remove("open");button?.setAttribute("aria-expanded","false")}));document.getElementById("year").textContent=new Date().getFullYear();const data=window.TTWORKS_DATA||{products:[],images:{},links:[]};const fallback=text=>{const d=document.createElement("div");d.className="image-fallback";d.textContent=text;return d};const grid=document.getElementById("product-grid");data.products.forEach(p=>{const card=document.createElement("article");card.className="product-card";const box=document.createElement("div");box.className="product-image";const img=new Image();img.alt=p.alt||(p.label+" 商品画像");img.src=p.image;img.onload=()=>box.appendChild(img);img.onerror=()=>box.appendChild(fallback(p.name));card.append(box);const heading=document.createElement("h3");heading.textContent=p.label;const detail=document.createElement("p");detail.textContent=p.name;card.append(heading,detail);if(p.url){const a=document.createElement("a");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";a.className="product-link";a.textContent="作品一覧を見る →";card.append(a)}grid?.appendChild(card)});document.querySelectorAll("[data-image-key]").forEach(slot=>{const path=data.images?.[slot.dataset.imageKey];if(!path)return;const img=new Image();img.alt="TTworks character collection";img.src=path;img.onload=()=>slot.replaceChildren(img)});const links=document.getElementById("external-links");data.links.forEach(item=>{const el=document.createElement(item.url?"a":"div");el.className=item.url?"external-link":"external-coming";if(item.url){el.href=item.url;el.target="_blank";el.rel="noopener noreferrer"}el.innerHTML="<span>"+item.name+"</span><small>"+(item.url?item.note:"Coming soon")+"</small>";links?.appendChild(el)});
// Verified product links are maintained in site-data.js.
const stickerGrid=document.getElementById("sticker-grid"), stickerFilters=document.getElementById("sticker-filters"), stickerSeries=document.getElementById("sticker-series");
const stickers=Array.isArray(data.stickers)?data.stickers:[];
if(stickerGrid&&stickerFilters&&stickers.length){
  const categories=["すべて",...new Set(stickers.map(s=>s.category))];
  let currentCategory="すべて",currentSeries="すべて";
  function renderSeries(){
    if(!stickerSeries)return;
    stickerSeries.replaceChildren();
    if(currentCategory==="すべて"){stickerSeries.hidden=true;return;}
    stickerSeries.hidden=false;
    const inCategory=stickers.filter(s=>s.category===currentCategory);
    const names=["すべて",...new Set(inCategory.map(s=>s.series).filter(Boolean))];
    names.forEach(name=>{
      const count=name==="すべて"?inCategory.length:inCategory.filter(s=>s.series===name).length;
      const b=document.createElement("button");b.type="button";b.dataset.series=name;
      b.textContent=(name==="すべて"?currentCategory+"をすべて":name)+"（"+count+"）";
      b.setAttribute("aria-pressed",String(name===currentSeries));
      b.addEventListener("click",()=>{currentSeries=name;renderSeries();renderStickers()});
      stickerSeries.append(b);
    });
  }
  function selectSeries(category,series){
    currentCategory=category;currentSeries=series;renderSeries();renderStickers();
  }
  const categoryShort={"釣り人シリーズ":"釣り","猫シリーズ":"猫","三国志シリーズ":"三国志","コーギー":"コーギー","ナース":"ナース"};
  function renderRepresentatives(){
    stickerGrid.replaceChildren();
    const seen=new Map();
    stickers.forEach(s=>{if(!seen.has(s.category))seen.set(s.category,s);});
    seen.forEach(rep=>{
      const count=stickers.filter(s=>s.category===rep.category).length;
      const article=document.createElement("article");article.className="sticker-card";
      const a=document.createElement("a");a.className="sticker-art";a.href="#sticker-catalog";
      const img=new Image();img.alt=rep.title;img.src=rep.image;img.loading="lazy";img.width=240;img.height=240;
      img.onerror=()=>a.replaceChildren(fallback(rep.title));a.append(img);
      a.addEventListener("click",e=>{e.preventDefault();selectSeries(rep.category,"すべて");});
      const body=document.createElement("div");body.className="sticker-card-copy";
      const label=document.createElement("p");label.className="sticker-category";label.textContent=rep.category;
      const h=document.createElement("h3");h.textContent=categoryShort[rep.category]||rep.category;
      const p=document.createElement("p");p.innerHTML="代表作："+rep.title+"<span style=\"white-space:nowrap\">（全"+count+"作品）</span>";
      const buy=document.createElement("a");buy.className="sticker-buy";buy.href="#sticker-catalog";buy.textContent="この種類をすべて見る →";
      buy.addEventListener("click",e=>{e.preventDefault();selectSeries(rep.category,"すべて");});
      body.append(label,h,p,buy);article.append(a,body);stickerGrid.append(article);
    });
    stickerFilters.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===currentCategory)));
  }
  function renderStickers(){
    if(currentCategory==="すべて"&&currentSeries==="すべて"){renderRepresentatives();return;}
    const visible=stickers.filter(s=>(currentCategory==="すべて"||s.category===currentCategory)&&(currentSeries==="すべて"||s.series===currentSeries));
    stickerGrid.replaceChildren();
    visible.forEach(s=>{
      const article=document.createElement("article");article.className="sticker-card";
      const a=document.createElement("a");a.className="sticker-art";a.href=s.url;a.target="_blank";a.rel="noopener noreferrer";
      const img=new Image();img.alt=s.title;img.src=s.image;img.loading="lazy";img.width=240;img.height=240;
      img.onerror=()=>a.replaceChildren(fallback(s.title));a.append(img);
      const body=document.createElement("div");body.className="sticker-card-copy";
      const label=document.createElement("p");label.className="sticker-category";label.textContent=s.series?s.category+"｜"+s.series:s.category;
      const h=document.createElement("h3");h.textContent=s.title;
      const p=document.createElement("p");p.textContent=s.description;
      const buy=document.createElement("a");buy.className="sticker-buy";buy.href=s.url;buy.target="_blank";buy.rel="noopener noreferrer";buy.textContent="LINE STOREで見る →";
      body.append(label,h,p,buy);article.append(a,body);stickerGrid.append(article);
    });
    stickerFilters.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===currentCategory)));
  }
  categories.forEach(category=>{
    const b=document.createElement("button");b.type="button";b.textContent=category;b.dataset.category=category;b.addEventListener("click",()=>{currentCategory=category;currentSeries="すべて";renderSeries();renderStickers()});stickerFilters.append(b);
  });
  renderSeries();
  renderStickers();
}
