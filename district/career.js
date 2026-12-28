// The server owns mission awards and replays. This panel only presents the latest snapshot.
;(function () {
  const paths = {
    close:'M6 6l12 12M18 6 6 18',
    next:'m9 5 7 7-7 7',
    lesson:'M9 17V6l11-2v11M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0Zm11-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0ZM9 10l11-2',
    battle:'M6 4h12v5a6 6 0 0 1-12 0ZM6 6H2v1a6 6 0 0 0 5 6m11-7h4v1a6 6 0 0 1-5 6m-5 2v5m-5 1h10',
    ghost:'M4 21V10a8 8 0 1 1 16 0v11l-4-3-4 3-4-3-4 3Zm5-11v2m6-2v2',
    check:'m4 12 5 5L20 6',
    star:'m12 2 3.1 6.4 7 1-5 4.9 1.2 7L12 18l-6.3 3.3 1.2-7-5-4.9 7-1Z',
    coin:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-6-3a5 5 0 1 0 0 6v-3h-4',
    clock:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM12 6v6l4 2',
    gift:'M3 9h18v4H3zm2 4v8h14v-8m-7-4v12m0-12c-1-4-2-6-5-6a3 3 0 0 0 0 6h5c1-4 2-6 5-6a3 3 0 0 1 0 6Z',
  }
  function node(parent,tag,className='',text='') {
    const el=document.createElement(tag)
    el.className=className
    el.textContent=text
    if(tag==='button')el.type='button'
    parent.append(el)
    return el
  }
  function icon(parent,key) {
    const ns='http://www.w3.org/2000/svg'
    const graphic=document.createElementNS(ns,'svg')
    graphic.setAttribute('viewBox','0 0 24 24')
    graphic.setAttribute('aria-hidden','true')
    const path=document.createElementNS(ns,'path')
    path.setAttribute('d',paths[key])
    graphic.append(path)
    parent.append(graphic)
  }
  function coins(parent,amount) {
    const label=node(parent,'span','cr-coins')
    icon(label,'coin')
    node(label,'span','','+'+amount)
    node(label,'span','cr-sr',' Groove Coins')
  }
  window.showCareer=function(config) {
    const already=document.getElementById('careerPanel')
    if(already)return already
    const dialog=node(document.body,'dialog')
    dialog.id='careerPanel'
    dialog.setAttribute('aria-label','Dancer dashboard')
    dialog.addEventListener('keydown',event=>event.stopPropagation())
    const hero=node(dialog,'div','cr-hero')
    const dismiss=node(dialog,'button','cr-close')
    dismiss.id='careerClose'
    dismiss.setAttribute('aria-label','Close')
    icon(dismiss,'close')
    const nav=node(dialog,'div','cr-nav')
    nav.setAttribute('role','tablist')
    nav.setAttribute('aria-label','Dancer progress')
    const body=node(dialog,'section','cr-body')
    body.id='careerContent'
    body.setAttribute('role','tabpanel')
    body.tabIndex=0
    let data=config.data, share=!!config.share, busy=false, ended=false, timer, lastReset
    const tabs=new Map()
    let active=config.tab||'missions'
    function close(action) {
      if(ended)return
      ended=true
      clearInterval(timer)
      if(dialog.open)dialog.close()
      dialog.remove()
      config.onClose?.()
      action?.()
    }
    dialog.addEventListener('close',()=>close())
    dismiss.onclick=()=>close()
    for(const [key,label] of [['missions','Missions'],['rank','Reputation'],['ghosts','Ghost Battles']]){
      const btn=node(nav,'button','',label)
      tabs.set(key,btn)
      btn.id='career-'+key
      btn.setAttribute('role','tab')
      btn.setAttribute('aria-controls',body.id)
      btn.onclick=()=>{active=key;render()}
      btn.onkeydown=event=>{
        const order=[...tabs.keys()]
        const n=order.indexOf(key)
        const idx={ArrowLeft:(n+2)%3,ArrowRight:(n+1)%3,Home:0,End:2}[event.key]
        if(typeof idx!=='number')return
        event.preventDefault()
        const next=tabs.get(order[idx])
        next.click()
        next.focus()
      }
    }
    async function refresh(remove=false) {
      if(busy||ended)return
      busy=true
      body.setAttribute('aria-busy','true')
      try{
        if(remove)await config.onRemove()
        data=await config.onRefresh()
      }catch{
        data=null
      }finally{
        busy=false
        body.removeAttribute('aria-busy')
        if(!ended)render()
      }
    }
    function header() {
      hero.replaceChildren()
      if(!data){node(hero,'div','cr-title','Dancer dashboard');return}
      const {level,title,progress,remaining}=config.rank(data.xp)
      const badge=node(hero,'div','cr-badge')
      node(badge,'span','','LVL')
      node(badge,'b','',level)
      const stats=node(hero,'div','cr-stats')
      node(stats,'div','cr-name',config.name||'Dancer')
      node(stats,'div','cr-title',title)
      const row=node(stats,'div','cr-progress')
      const bar=node(row,'div','cr-bar')
      node(bar,'div').style.width=(level>=100?100:progress)+'%'
      node(row,'span','',level>=100?'Max level':remaining+' XP to level '+(level+1))
    }
    function missions() {
      const n=data.missions.filter(m=>m.done).length
      const row=node(body,'div','cr-heading')
      node(row,'h2','',n===3?'All missions clear!':'Daily missions')
      const reset=node(row,'span','cr-reset')
      icon(reset,'clock')
      const clock=node(reset,'span')
      const update=()=>{
        const ms=Date.parse(data.resetAt)-Date.now()
        if(!Number.isFinite(ms))clock.textContent='Midnight PT'
        else if(ms<=0){
          clearInterval(timer)
          if(lastReset===data.resetAt){
            clock.textContent='Reopen to refresh'
            return
          }
          lastReset=data.resetAt
          clock.textContent='Refreshing…'
          void refresh()
        }else{
          const mins=Math.ceil(ms/60000)
          clock.textContent='Resets in '+Math.floor(mins/60)+'h '+mins%60+'m'
        }
      }
      timer=setInterval(update,15000)
      update()
      node(body,'p','cr-sub',n+' of 3 complete · Coins collected automatically')
      for(const m of data.missions){
        const pick=node(body,m.done?'div':'button','cr-mission cr-'+m.kind+(m.done?' cr-done':''))
        if(!m.done){
          pick.dataset.mission=m.id
          pick.onclick=()=>close(()=>config.onMission(m))
        }
        const mark=node(pick,'span','cr-icon')
        icon(mark,m.done?'check':m.kind)
        const copy=node(pick,'span','cr-copy')
        node(copy,'span','cr-tag',m.done?'Complete':({lesson:'Studio',battle:'Battle',ghost:'Ghost battle'})[m.kind])
        node(copy,'b','',m.text)
        coins(pick,m.coins)
        if(!m.done)icon(pick,'next')
      }
      const bonus=node(body,'div','cr-bonus')
      icon(node(bonus,'div','cr-prize'),data.bonusEarned?'check':'gift')
      const copy=node(bonus,'div','cr-copy')
      node(copy,'b','',data.bonusEarned?'Daily bonus earned':'Complete all three')
      const steps=node(copy,'div','cr-steps')
      for(let i=0;i<3;i++)node(steps,'i',i<n?'cr-on':'')
      coins(bonus,data.bonus)
      if(config.guest)guestSave()
    }
    function reputation() {
      const level=config.rank(data.xp).level
      const row=node(body,'div','cr-heading')
      node(row,'h2','','Reputation')
      node(row,'b','cr-total',data.xp.toLocaleString('en-US')+' XP')
      node(body,'p','cr-sub','Land a tap and finish a lesson or battle for 10 XP. Score 90+ for 10 extra. Every 100 XP earns a level.')
      for(const [i,[start,name]] of config.ladder.entries()){
        const last=(config.ladder[i+1]?.[0]??101)-1
        const current=level>=start&&level<=last
        const line=node(body,'div','cr-rank'+(current?' cr-current':level>last?' cr-earned':''))
        node(line,'span','cr-range',start===last?'Lv. '+start:'Lv. '+start+'–'+last)
        node(line,'b','',name)
        if(current)node(line,'span','cr-now','You')
        else if(level>last)icon(line,'check')
        else icon(line,'star')
      }
      if(config.guest)guestSave()
    }
    function guestSave(){
      const link=node(body,'button','cr-link','Sign in to save your progress')
      link.onclick=()=>close(config.onSignIn)
    }
    function ghosts() {
      node(body,'h2','','Ghost battles')
      node(body,'p','cr-sub','Nova and Rio switch songs at midnight Pacific. Player recordings keep their original tracks. Each battle costs 15 stamina.')
      for(const g of data.ghosts){
        const pick=node(body,'button','cr-replay')
        pick.dataset.ghost=g.id
        pick.onclick=()=>close(()=>config.onPlay(g))
        const score=node(pick,'span','cr-score')
        node(score,'b','',g.score)
        node(score,'span','','Score')
        const copy=node(pick,'span','cr-copy')
        node(copy,'span','cr-tag',g.own?'Your recording':g.house?'Daily ghost':'Recorded dancer')
        node(copy,'b','',g.nickname)
        node(copy,'span','cr-track',[g.title,g.bars+' bars',Math.round(g.bpm*100)/100+' BPM'].filter(Boolean).join(' · '))
        node(pick,'span','cr-play','Battle')
      }
      if(!data.ghosts.length)node(body,'p','cr-sub','No recordings available yet.')
      if(config.guest){
        const link=node(body,'button','cr-link','Sign in to share your ghost')
        link.onclick=()=>close(config.onSignIn)
        return
      }
      const sharing=node(body,'div','cr-sharing')
      const label=node(sharing,'label')
      const toggle=node(label,'input')
      toggle.type='checkbox'
      toggle.checked=share
      toggle.id='careerShare'
      toggle.setAttribute('aria-describedby','careerDisclosure')
      node(label,'b','','Share my latest battle')
      node(sharing,'p','cr-sub','Other dancers can play your recorded taps and see your dancer name and outfit. Each new qualifying battle replaces the last. Switching this off stops future sharing.').id='careerDisclosure'
      toggle.onchange=()=>{
        share=toggle.checked
        config.onShare(share)
      }
      if(data.ghosts.some(g=>g.own)){
        const remove=node(sharing,'button','cr-link','Remove my recording')
        remove.id='careerRemove'
        remove.onclick=()=>{
          remove.disabled=true
          remove.textContent='Removing…'
          void refresh(true)
        }
      }
    }
    function render(){
      clearInterval(timer)
      if(!tabs.has(active))active='missions'
      for(const [key,btn] of tabs) {
        btn.setAttribute('aria-selected',String(active===key))
        btn.tabIndex=active===key?0:-1
      }
      body.setAttribute('aria-labelledby','career-'+active)
      body.replaceChildren()
      body.scrollTop=0
      header()
      if(!data){
        node(body,'h2','','Progress unavailable')
        node(body,'p','cr-sub','Check your connection and try loading your progress again.')
        node(body,'button','cr-play','Retry').onclick=event=>{
          event.currentTarget.disabled=true
          void refresh()
        }
        return
      }
      if(active==='missions')missions()
      else if(active==='rank')reputation()
      else ghosts()
    }
    render()
    dialog.showModal()
    tabs.get(active).focus({preventScroll:true})
    return dialog
  }
})()
