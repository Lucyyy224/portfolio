// Shared interactions for the portfolio. Everything here is an extra: pages work without it.
{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)]
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
const mouse=matchMedia('(hover:hover) and (pointer:fine)').matches
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const make=(tag,props)=>Object.assign(document.createElement(tag),props)

// Menu: comes back when you scroll up
const mast=$('.mast'),tabs=$('.tabs')
if(tabs){
  let last=scrollY
  addEventListener('scroll',()=>{
    const y=scrollY
    if(Math.abs(y-last)<6&&y>400)return
    const show=y>400&&y<last
    if(show&&!tabs.classList.contains('float'))mast.style.minHeight=mast.offsetHeight+'px'
    tabs.classList.toggle('float',show)
    if(!show)mast.style.minHeight=''
    last=y
  },{passive:true})
}

// Menu: the sticker for the section on screen stands up
const links=$$('.tabs a[href^="#"]')
if(links.length){
  const spy=new IntersectionObserver(list=>{
    for(const e of list){
      const a=links.find(l=>l.hash==='#'+e.target.id)
      a.classList.toggle('on',e.isIntersecting)
      e.isIntersecting?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current')
    }
  },{rootMargin:'-45% 0px -54% 0px'})
  for(const a of links){const s=$(a.hash);if(s)spy.observe(s)}
}

// Hero: handwriting writes itself, words drift with the pointer, stars show their project
const hero=$('.hero')
if(hero){
  if(!calm)$$('.note path').forEach((p,i)=>{
    p.setAttribute('pathLength',1)
    p.style.setProperty('--i',i)
    p.classList.add('ink')
    p.onanimationend=()=>p.classList.remove('ink')
  })
  if(mouse){
    for(const dot of $$('.dot',hero)){
      const cover=$(`.card[href="${dot.getAttribute('href')}"] img`)
      if(cover)dot.append(make('img',{className:'peek',src:cover.getAttribute('src'),alt:''}))
    }
    if(!calm){
      let x=0,y=0,tx=0,ty=0,busy=false
      const step=()=>{
        x+=(tx-x)*.09;y+=(ty-y)*.09
        hero.style.setProperty('--x',x.toFixed(3));hero.style.setProperty('--y',y.toFixed(3))
        busy=Math.abs(tx-x)+Math.abs(ty-y)>.004
        if(busy)requestAnimationFrame(step)
      }
      const go=(a,b)=>{tx=a;ty=b;if(!busy){busy=true;requestAnimationFrame(step)}}
      hero.addEventListener('pointermove',e=>{
        const r=hero.getBoundingClientRect()
        go((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1)
      })
      hero.addEventListener('pointerleave',()=>go(0,0))
    }
  }
}

// Covers: move across a cover to flip through that project's spreads
if(mouse){
  const tag=make('span',{id:'tag',className:'stamp',ariaHidden:'true'})
  document.body.append(tag)
  let rest=()=>{},px=0,py=0
  for(const card of $$('.card[data-spreads]')){
    const frame=$('.frame',card),[from,to]=card.dataset.spreads.split('-').map(Number)
    let pages=null,shown=-1
    const show=n=>{
      if(n===shown)return
      shown=n
      pages.forEach((p,i)=>p.classList.toggle('on',i===n-1))
      tag.textContent=n?n+' / '+pages.length:'View'
    }
    const move=e=>{
      // Scrolling under a still pointer is not a move: keep the cover
      if(e.clientX===px&&e.clientY===py)return
      px=e.clientX;py=e.clientY
      rest=()=>{show(0);tag.classList.remove('on')}
      tag.classList.add('on')
      tag.style.translate=e.clientX+'px '+e.clientY+'px'
      const r=frame.getBoundingClientRect()
      show(clamp(Math.floor((e.clientX-r.left)/r.width*(pages.length+1)),0,pages.length))
    }
    frame.addEventListener('pointerenter',e=>{
      pages??=Array.from({length:to-from+1},(_,i)=>{
        const img=make('img',{className:'page',alt:'',src:`web/sm-itp-${from+i}.jpg`})
        frame.append(img)
        return img
      })
      move(e)
    })
    frame.addEventListener('pointermove',move)
    frame.addEventListener('pointerleave',()=>rest())
  }
  addEventListener('pointermove',e=>{px=e.clientX;py=e.clientY},{passive:true})
  addEventListener('scroll',()=>rest(),{passive:true})
}

// Contact: copy the address
const copy=$('.copy')
if(copy)copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(copy.dataset.copy);copy.textContent='Copied ★'}
  catch{getSelection().selectAllChildren($('.mail'));copy.textContent='Selected, now press copy'}
  setTimeout(()=>copy.textContent='Copy email',2000)
}

// Going to a project: its title travels to the next page
for(const a of $$('.card'))a.addEventListener('click',()=>{
  $$('.card strong').forEach(s=>s.style.viewTransitionName='')
  $('strong',a).style.viewTransitionName='project-title'
})
addEventListener('pageshow',e=>{if(e.persisted)$$('.card strong').forEach(s=>s.style.viewTransitionName='')})

// Spreads: full-screen viewer. Click to zoom, drag to move, arrows to turn the page
const spreads=$$('.spread a')
if(spreads.length){
  const lens=make('dialog',{id:'lens',ariaLabel:$('h1').textContent+', full-size pages'})
  lens.innerHTML=`<section class="stage" tabindex="0"><img alt="" draggable="false"></section>
<footer><button data-do="prev" aria-label="Previous page">←</button><output aria-live="polite"></output><button data-do="next" aria-label="Next page">→</button><button data-do="zoom" aria-label="Zoom in" aria-pressed="false">+</button><button data-do="close" aria-label="Close">×</button></footer>`
  document.body.append(lens)
  const stage=$('.stage',lens),pic=$('img',lens),zoomer=$('[data-do=zoom]',lens)
  let at=0,big=false
  // fx, fy: the point of the picture (0 to 1) to keep in the middle
  const zoom=(on,fx=.5,fy=.5)=>{
    big=on
    lens.classList.toggle('big',on)
    zoomer.textContent=on?'−':'+'
    zoomer.ariaLabel=on?'Zoom out':'Zoom in'
    zoomer.ariaPressed=on
    stage.scrollTo({left:fx*pic.offsetWidth-stage.clientWidth/2,top:fy*pic.offsetHeight-stage.clientHeight/2,behavior:'instant'})
  }
  const open=i=>{
    at=(i+spreads.length)%spreads.length
    const small=$('img',spreads[at]),full=spreads[at].href
    pic.src=small.currentSrc||small.src
    pic.alt=small.alt
    const load=new Image()
    load.src=full
    load.decode().then(()=>{if(spreads[at].href===full)pic.src=full},()=>{})
    $('output',lens).textContent=at+1+' / '+spreads.length
    if(!lens.open)lens.showModal()
    zoom(false)
    stage.focus({preventScroll:true})
  }
  spreads.forEach((a,i)=>a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey)return
    e.preventDefault()
    open(i)
  }))
  const act={prev:()=>open(at-1),next:()=>open(at+1),zoom:()=>zoom(!big),close:()=>lens.close()}
  lens.addEventListener('click',e=>act[e.target.dataset?.do]?.())
  lens.addEventListener('keydown',e=>{
    if(!big&&e.key==='ArrowLeft')act.prev()
    if(!big&&e.key==='ArrowRight')act.next()
    if(e.key==='+'||e.key==='=')zoom(true)
    if(e.key==='-')zoom(false)
  })
  let hold=null,moved=false
  stage.addEventListener('pointerdown',e=>{
    moved=false
    if(e.pointerType==='mouse'&&e.button===0)hold={x:e.clientX,y:e.clientY,l:stage.scrollLeft,t:stage.scrollTop}
  })
  addEventListener('pointermove',e=>{
    if(!hold)return
    const dx=e.clientX-hold.x,dy=e.clientY-hold.y
    if(Math.hypot(dx,dy)>5)moved=true
    stage.scrollLeft=hold.l-dx;stage.scrollTop=hold.t-dy
  })
  addEventListener('pointerup',()=>hold=null)
  stage.addEventListener('click',e=>{
    if(moved)return
    if(e.target!==pic)return big?zoom(false):lens.close()
    const r=pic.getBoundingClientRect()
    zoom(!big,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
  })
}
}
