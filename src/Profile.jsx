import React,{useEffect,useState} from 'react';
import {linkProfile} from './Sharing.jsx';
const request=window.fetch.bind(window);
export async function signOut(){
 await request('/api/profile',{method:'POST',body:JSON.stringify({action:'logout'})});
 sessionStorage.clear();location.replace('/');
}
export default function Profile({children}){
 const [profile,set]=useState(),[create,toggle]=useState(false),[busy,wait]=useState(false),[error,say]=useState('');
 async function load(input){
  wait(true);say('');
  try{
   const response=await request('/api/profile',input?{method:'POST',body:JSON.stringify(input)}:{});
   const data=await response.json();if(!response.ok)throw Error(data.error);
   if(data.id){
    window.deskName=data.name;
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
 if(profile?.id)return children;
 return <main style={{maxWidth:430,margin:'10vh auto',padding:20}}>
 <form className="panel" style={{display:'grid',gap:16}} onSubmit={e=>{e.preventDefault();load({...Object.fromEntries(new FormData(e.currentTarget)),action:create?'create':'login'})}}>
 <h1>Study Desk</h1>
 <h2>{create?'Create local account':'Sign in on this computer'}</h2>
 {profile?.first&&<p>The first account keeps this installation’s existing study history. Additional accounts start fresh.</p>}
 <label>Username<input required name="name" autoComplete="username" minLength={2} maxLength={40}/></label>
 <label>Password<input required type="password" name="password" autoComplete={create?'new-password':'current-password'} minLength={8} maxLength={256}/></label>
 {error&&<p role="alert">{error}</p>}
 <button className="button primary" disabled={busy}>{busy?'Please wait…':create?'Create account':'Sign in'}</button>
 {!profile?.first&&<button className="text-button" type="button" onClick={()=>{say('');toggle(!create)}}>{create?'Back to sign in':'Create a local account'}</button>}
 </form></main>
}
