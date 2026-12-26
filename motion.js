/* A small progressive enhancement layer. Reads existing chart values only. */
(()=>{
'use strict';
const root=document.getElementById('content');
if(!root)return;
const NS='http://www.w3.org/2000/svg', q=(el,s)=>[...el.querySelectorAll(s)], svgEl=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const tip=document.createElement('div');
tip.id='chart-tooltip';tip.className='chart-tooltip';tip.setAttribute('role','tooltip');tip.setAttribute('aria-hidden','true');document.body.append(tip);
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function place(x,y){const gap=14,w=tip.offsetWidth,h=tip.offsetHeight;let l=x+gap,t=y+gap;if(l+w>innerWidth-8)l=x-w-gap;if(t+h>innerHeight-8)t=y-h-gap;tip.style.left=Math.max(8,Math.min(l,innerWidth-w-8))+'px';tip.style.top=Math.max(8,Math.min(t,innerHeight-h-8))+'px'}
function open(title,value,rows,x,y){tip.replaceChildren();if(title)tip.append(node('div','chart-tooltip-title',title));if(value)tip.append(node('div','chart-tooltip-single',value));if(rows)for(const r of rows){const row=node('div','chart-tooltip-row'+(r.near?' is-near':'')),dot=node('i');dot.style.backgroundColor=r.color;row.append(dot,node('span','',r.name),node('strong','',r.value));tip.append(row)}tip.classList.add('show');tip.setAttribute('aria-hidden','false');place(x,y)}
function close(){tip.classList.remove('show');tip.setAttribute('aria-hidden','true')}
function periodLabel(s){if(/^\d{4}-\d{2}$/.test(s)){const [y,m]=s.split('-').map(Number);return new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,1)))}return s}
function formatTitle(raw){const parts=raw.split(' · ');return parts.length>1?[parts.shift(),parts.join(' · ')]:['',raw]}
function panelTitle(el){return el.closest('.panel')?.querySelector(':scope > h3')?.textContent||''}
function makeTip(el,title,value){if(!el||el.dataset.tipBound)return;el.dataset.tipBound='1';if(el.hasAttribute('title'))el.removeAttribute('title');for(const t of q(el,':scope > title'))t.remove();el.setAttribute('aria-label',[title,value].filter(Boolean).join(': '));if(!el.matches('[data-node],[data-edge]'))el.setAttribute('role','img');el.tabIndex=0;
 const enter=e=>open(title,value,null,e.clientX,e.clientY);
 el.addEventListener('pointerenter',enter);el.addEventListener('pointermove',e=>place(e.clientX,e.clientY));el.addEventListener('pointerleave',close);
 el.addEventListener('focus',()=>{const b=el.getBoundingClientRect();open(title,value,null,b.left+b.width/2,b.top+b.height/2)});el.addEventListener('blur',close);el.addEventListener('keydown',e=>{if(e.key==='Escape'){close();el.blur()}})
}
function enhanceLine(svg){
 if(svg.dataset.enhanced)return;svg.dataset.enhanced='yes';const legend=svg.nextElementSibling;
 if(!legend?.classList.contains('chart-legend'))return;
 const groups=q(legend,'span').map((label,i)=>{const chip=label.querySelector('i'),name=label.textContent.trim(),color=chip.style.background;
 const matchColor=el=>el.getAttribute(el.tagName.toLowerCase()==='circle'?'fill':'stroke')?.toLowerCase()===colorKey;
 const probe=document.createElement('span');probe.style.color=color;document.body.append(probe);const computed=getComputedStyle(probe).color;probe.remove();
 const colorKey=(()=>{const m=computed.match(/\d+/g);return m?.length>=3?'#'+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join(''):color.toLowerCase()})();
 const paths=q(svg,'.series').filter(matchColor),points=q(svg,'.point').filter(matchColor).map(c=>{const title=c.querySelector('title')?.textContent||'',split=title.lastIndexOf(': '),part=title.slice(0,split).split(' · '),key=part.at(-1),value=title.slice(split+2);c.querySelector('title')?.remove();return {el:c,x:+c.getAttribute('cx'),y:+c.getAttribute('cy'),key,value}});const button=node('button','legend-toggle');button.type='button';button.setAttribute('aria-pressed','true');button.setAttribute('aria-label',name+' — показать или скрыть линию');const indicator=chip.cloneNode(true);button.append(indicator,document.createTextNode(name));label.replaceWith(button);return {name,color:colorKey,paths,points,button,visible:true}});
 const coordinates=[...new Map(groups.flatMap(g=>g.points).map(p=>[p.x,p.key])).entries()].sort((a,b)=>a[0]-b[0]);
 if(!coordinates.length)return;
 const overlay=svgEl('g',{'class':'chart-overlay','aria-hidden':'true','visibility':'hidden'});svg.append(overlay);let hover=null,legendHover=null,keyboardIndex=0;
 const hint=node('div','chart-hint','Наведите на график для деталей. Нажмите на имя в легенде, чтобы скрыть или вернуть линию.');legend.after(hint);
 const aria=svg.getAttribute('aria-label')||'График';svg.tabIndex=0;svg.setAttribute('aria-label',aria+'. Стрелки влево и вправо: значения по периодам.');
 function style(active){for(const g of groups){for(const el of [...g.paths,...g.points.map(p=>p.el)]){el.classList.toggle('is-hidden',!g.visible);el.classList.toggle('is-muted',!!active&&g!==active&&g.visible);el.classList.toggle('is-highlighted',g===active&&g.visible)}}}
 function clear(){hover=null;overlay.setAttribute('visibility','hidden');overlay.replaceChildren();style(legendHover);close()}
 function show(index,px,py,localY=null){keyboardIndex=index;const [x,key]=coordinates[index],visible=groups.filter(g=>g.visible).map(g=>({g,p:g.points.find(p=>p.x===x)})).filter(o=>o.p);if(!visible.length){clear();return}
 let nearest=null;
 if(localY!==null){const best=visible.reduce((a,b)=>Math.abs(a.p.y-localY)<Math.abs(b.p.y-localY)?a:b);if(Math.abs(best.p.y-localY)<25)nearest=best.g}
 hover=nearest;style(legendHover||hover);overlay.replaceChildren(svgEl('line',{'class':'chart-guide',x1:x,x2:x,y1:22,y2:230}));for(const {g,p} of visible)overlay.append(svgEl('circle',{'class':'chart-ring',cx:x,cy:p.y,r:g===nearest?6.8:4.9,fill:g.color}));overlay.setAttribute('visibility','visible');
 open(periodLabel(key),null,visible.map(({g,p})=>({name:g.name,color:g.color,value:p.value,near:g===nearest})),px,py)
 }
 for(const g of groups){
 g.button.addEventListener('pointerenter',()=>{legendHover=g.visible?g:null;style(legendHover)});
 g.button.addEventListener('pointerleave',()=>{legendHover=null;style(hover)});
 g.button.addEventListener('focus',()=>{legendHover=g.visible?g:null;style(legendHover)});
 g.button.addEventListener('blur',()=>{legendHover=null;style(hover)});
 g.button.addEventListener('click',()=>{g.visible=!g.visible;g.button.setAttribute('aria-pressed',String(g.visible));legendHover=g.visible?g:null;clear();style(legendHover)})
 }
 svg.addEventListener('pointermove',e=>{const m=svg.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());if(p.x<44||p.x>797||p.y<6||p.y>245){clear();return}const i=coordinates.reduce((best,[x],i)=>Math.abs(x-p.x)<Math.abs(coordinates[best][0]-p.x)?i:best,0);show(i,e.clientX,e.clientY,p.y)});
 svg.addEventListener('pointerleave',clear);
 svg.addEventListener('focus',()=>{const r=svg.getBoundingClientRect();show(keyboardIndex,r.left+r.width/2,r.top+Math.min(90,r.height/2))});
 svg.addEventListener('blur',clear);
 svg.addEventListener('keydown',e=>{if(e.key==='Escape'){clear();svg.blur();return}if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=e.key==='Home'?0:e.key==='End'?coordinates.length-1:Math.max(0,Math.min(coordinates.length-1,keyboardIndex+(e.key==='ArrowRight'?1:-1)));const m=svg.getScreenCTM();if(!m)return;const p=new DOMPoint(coordinates[i][0],50).matrixTransform(m);show(i,p.x,p.y)});
}
function enhanceNetwork(svg){if(svg.dataset.enhanced)return;svg.dataset.enhanced='yes';const nodes=q(svg,'[data-node]'),edges=q(svg,'[data-edge]');function reset(){for(const el of edges)el.classList.remove('link-muted','link-active');for(const el of nodes)el.classList.remove('node-muted')}
 for(const g of nodes){const label=g.querySelector('circle > title')?.textContent||'',split=label.lastIndexOf(': ');makeTip(g,label.slice(0,split),label.slice(split+2)+' сообщений');g.querySelector('circle > title')?.remove();g.setAttribute('role','button');const activate=()=>{for(const line of edges){const near=line.dataset.edge.split('|').includes(g.dataset.node);line.classList.toggle('link-active',near);line.classList.toggle('link-muted',!near)}};g.addEventListener('pointerenter',activate);g.addEventListener('pointerleave',reset);g.addEventListener('focus',activate);g.addEventListener('blur',reset);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}})}
 for(const edge of edges){const label=edge.querySelector('title')?.textContent||'',split=label.lastIndexOf(': ');makeTip(edge,label.slice(0,split),label.slice(split+2));edge.setAttribute('role','button');const activate=()=>{for(const e of edges){e.classList.toggle('link-active',e===edge);e.classList.toggle('link-muted',e!==edge)}for(const g of nodes)g.classList.toggle('node-muted',!edge.dataset.edge.split('|').includes(g.dataset.node))};edge.addEventListener('pointerenter',activate);edge.addEventListener('pointerleave',reset);edge.addEventListener('focus',activate);edge.addEventListener('blur',reset);edge.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();edge.dispatchEvent(new MouseEvent('click',{bubbles:true}))}})}
}
const watched=new WeakSet();
const appear='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const en of entries){if(!en.isIntersecting)continue;const el=en.target;appear.unobserve(el);el.classList.add('motion-ready');setTimeout(()=>el.classList.remove('motion-ready'),900)}},{threshold:.08}):null;
function enhance(){
 close();
 for(const el of q(root,'.calmonth>div[title],.heat>i[title],.rank-cell[title],.stackbar>i[title],.segment[title],.tokens>span[title]')){
 const raw=el.title;let title=panelTitle(el),value=raw;
 if(el.matches('.calmonth>div')){const [k,v]=formatTitle(raw);title=periodLabel(k);value=v+' сообщений'}
 else if(el.matches('.heat>i')){const [k,v]=formatTitle(raw);title=k;value=v+' сообщений'}
 else if(el.matches('.rank-cell')){const row=el.closest('tr'),col=el.closest('td')?.cellIndex;title=row?.cells[0]?.textContent+' · '+el.closest('table')?.tHead?.rows[0]?.cells[col]?.textContent}
 else if(el.matches('.stackbar>i')){title=el.closest('.yearrow')?.querySelector('strong')?.textContent;value=raw}
 else if(el.matches('.segment')){title=el.closest('.members-row')?.querySelector('.person strong')?.textContent}
 else if(el.matches('.tokens>span')){title=el.textContent.trim();value=raw+' употреблений'}
 makeTip(el,title,value)
 }
 for(const el of q(root,'.bar-row')){const title=el.firstElementChild?.textContent?.trim(),value=el.querySelector('.val')?.textContent?.trim();makeTip(el,title,value);el.firstElementChild?.removeAttribute('title')}
 for(const el of q(root,'.line-chart'))enhanceLine(el);
 for(const el of q(root,'.network'))enhanceNetwork(el);
 for(const el of q(root,'.panel,.card,.awards'))if(!watched.has(el)){watched.add(el);q(el,'.calmonth>div,.bar-row .fill,.stackbar,.heat>i,.rank-cell').forEach((n,i)=>n.style.setProperty('--stagger',Math.min(180,i*9)+'ms'));appear?.observe(el)}
}
new MutationObserver(()=>enhance()).observe(root,{childList:true});
enhance();
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
window.addEventListener('scroll',close,{passive:true});
window.addEventListener('resize',close,{passive:true});
})();
