export const login=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Groove District • Private preview</title>
<style>body{margin:0;background:radial-gradient(ellipse at top,#38245a,#110f21 70%);color:white;font:16px system-ui;min-height:100dvh;display:grid;place-items:center}main{padding:28px;text-align:center}small{color:#70ffde;letter-spacing:3px;font-weight:bold}h1{font-size:clamp(30px,7vw,54px);letter-spacing:-.05em;margin:14px 0}p{color:#d7cfea;max-width:340px;margin:16px auto;line-height:1.5}button{background:#70ffde;border:none;border-radius:24px;padding:14px 26px;font:bold 16px system-ui;cursor:pointer}button:disabled{opacity:.65}</style>
<main><small>BEATFIRST / PRIVATE PREVIEW</small><h1>Groove District</h1><p>Sign in with your approved Google account to load your dancer and saved progress.</p><button>Sign in with Google</button><p role="status"></p></main>
<script>
const btn=document.querySelector('button'),msg=document.querySelector('[role=status]')
btn.onclick=async()=>{
 btn.disabled=true
 msg.textContent='Opening Google…'
 try{
 const {csrfToken}=await (await fetch('/api/auth/csrf',{cache:'no-store'})).json()
 if(!csrfToken)throw Error()
 const res=await fetch('/api/auth/signin/google?prompt=select_account',{method:'POST',headers:{'X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken,callbackUrl:location.origin+'/groove'})})
 const dest=new URL((await res.json()).url)
 if(!res.ok||dest.origin!=='https://accounts.google.com')throw Error()
 location.assign(dest.href)
 }catch{
 msg.textContent='Google sign-in could not start. Reload the preview and try again.'
 btn.disabled=false
 }
}
window.onpageshow=()=>{btn.disabled=false;msg.textContent=''}
if(new URLSearchParams(location.search).get('switch')==='1'){history.replaceState(null,'','/groove');window.addEventListener('pageshow',()=>btn.click(),{once:true})}
</script></html>`

export const guestLogin=login.replace('<h1>Groove District</h1>',`<h1>Groove District</h1>
<a href="/groove/guest" style="display:inline-block;background:#77ffdc;color:#170e32;padding:15px 30px;font-weight:800;border-radius:28px;text-decoration:none">Play as guest</a>
<p style="max-width:310px;margin:16px auto 32px">Meet dancers, wave and challenge them to unranked battles. Guest progress lasts in this tab. Sign in before closing it to keep your progress.</p><p style="max-width:330px;font-size:12px">The owner can see your dancer name, play activity and approximate city based on your connection. A random browser ID counts guest visits and returns. <a href="/privacy#groove" style="color:#77ffdc">Privacy details</a></p>`)
