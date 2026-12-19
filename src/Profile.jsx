import React,{useEffect,useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import {linkProfile} from './Sharing.jsx';
const request=window.fetch.bind(window);
export async function signOut(){
 const res=await request('/api/profile',{method:'POST',body:JSON.stringify({action:'logout'})}).catch(()=>null);
 if(!res?.ok){alert('Could not sign out. Check that the server is running and try again.');return}
 sessionStorage.clear();location.replace('/');
}
export default function Profile({children}){
 const [visible,setVisible]=useState(false);
 const [profile,set]=useState(),[create,toggle]=useState(false),[busy,wait]=useState(false),[error,say]=useState('');
 async function load(input){
  wait(true);say('');
  try{
   const response=await request('/api/profile',input?{method:'POST',body:JSON.stringify(input)}:{});
   const data=await response.json();if(!response.ok)throw Error(data.error||'Session check failed');
   if(data.id){
    window.deskName=data.name;window.deskId=data.id;
    for(const prefix of ['study-desk-timer-','density-','deskNotify-']){
     for(const suffix of prefix==='deskNotify-'?['','-auto','-seen']:['']){
      const old=prefix+data.name+suffix,next=prefix+data.id+suffix;
      if(input?.action!=='create'&&localStorage[old]!=null&&localStorage[next]==null)localStorage[next]=localStorage[old];
      if(old!==next)localStorage.removeItem(old);
     }
    }
    window.fetch=async(resource,options={})=>{
     const dest=new URL(resource.url||resource,location.href);
     if(dest.origin!==location.origin||!dest.pathname.startsWith('/api/'))return request(resource,options);
     const headers=new Headers(options.headers||resource.headers);
     headers.set('X-Desk-Id',data.id);
     const res=await request(resource,{...options,headers});
     if(res.status===401)location.reload();
     return res;
    };
    linkProfile(data.id);
   }
   set(data);if(data.first)toggle(true);
  }catch(e){say(e.message)}finally{wait(false)}
 }
 useEffect(()=>{load()},[]);
 if(!profile){
  if(!error)return null;
  return <main className="startup"><p role="alert">Couldn’t check your session.</p><button className="button primary" onClick={()=>load()}>Try again</button></main>;
 }
 if(profile.id)return children;
 return <main className='desk-entry'>
 <form className="panel" style={{display:'grid',gap:16}} onSubmit={e=>{e.preventDefault();load({...Object.fromEntries(new FormData(e.currentTarget)),action:create?'create':'login'})}}>
 <div className="desk-wordmark"><img src="/study-desk-192.png" width="36" height="36" alt=""/>Study Desk</div>
 <h2>{create?'Create local account':'Sign in'}</h2>
 {profile?.first&&<p>This first profile will keep your existing study history.</p>}
 <label>Username<input required name="name" autoComplete="username" minLength={2} maxLength={40}/></label>
 <div className="entry-password"><label htmlFor="desk-password">Password</label>
 <input id="desk-password" placeholder={create?"At least 8 characters":""} required type={visible?'text':'password'} name="password" autoComplete={create?'new-password':'current-password'} minLength={8} maxLength={256}/>
 <button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>
  {visible?<EyeOff size={18}/>:<Eye size={18}/>}
 </button></div>
 <label style={{display:'flex',alignItems:'center',gap:9,cursor:'pointer'}}>
  <input type="checkbox" name="remember" style={{width:16,height:16,minHeight:16,margin:0,accentColor:'#333'}}/>Remember me on this device
 </label>
 {error&&<p role="alert">{error}</p>}
 <button className="button primary" disabled={busy}>{busy?'Please wait…':create?'Create account':'Sign in'}</button>
 {profile?.ownerOnly&&<small>Administrator sign-in only</small>}
 {!profile?.ownerOnly&&!profile?.first&&<button className="text-button" type="button" onClick={()=>{say('');setVisible(false);toggle(!create)}}>{create?'Back to sign in':'Create a local account'}</button>}
 </form></main>
}
