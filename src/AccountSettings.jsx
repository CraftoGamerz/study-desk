import React,{useState} from 'react';
import {UserRound,KeyRound,MonitorOff,ChevronDown} from 'lucide-react';

export default function AccountSettings(){
 const [open,setOpen]=useState(''),[busy,wait]=useState(false),[message,say]=useState('');
 async function submit(e){
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.currentTarget));
  if(open==='password'&&data.newPassword!==data.confirm){say('Passwords do not match.');return}
  delete data.confirm;wait(true);say('');
  try{
   const res=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action:open})});
   const result=await res.json();if(!res.ok)throw Error(result.error);
   window.deskName=result.name;window.dispatchEvent(new Event('desk-rename'));
   say(open==='revoke'?'Other sessions signed out.':open==='rename'?'Username updated.':'Password updated.');
   setOpen('');
  }catch(error){say(error.message)}finally{wait(false)}
 }
 return <section className="panel desk-security"><h2>Account</h2>
 {[[UserRound,'rename','Change username'],[KeyRound,'password','Change password'],[MonitorOff,'revoke','Sign out other sessions']].map(([Icon,id,title])=><div key={id}>
 <button className="security-trigger" disabled={busy} aria-expanded={id===open} onClick={()=>{say('');setOpen(id===open?'':id)}}><Icon size={17}/>{title}<ChevronDown size={16}/></button>
 {open===id&&<form onSubmit={submit}>
 {id==='rename'?<label>New username<input name="newName" autoComplete="username" required minLength={2} maxLength={40} defaultValue={window.deskName}/></label>:<input name="name" autoComplete="username" hidden readOnly value={window.deskName}/>}
 <label>Current password<input required name="password" type="password" autoComplete="current-password" maxLength={256}/></label>
 {id==='password'&&<><label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={256} placeholder="At least 8 characters" required/></label>
 <label>Confirm password<input name="confirm" type="password" autoComplete="new-password" required maxLength={256}/></label></>}
 <small>Other sessions for this account will be signed out.</small>
 <div className="button-row"><button className="button primary" disabled={busy}>{busy?'Saving…':id==='revoke'?'Sign out others':'Save changes'}</button><button type="button" className="text-button" disabled={busy} onClick={()=>{setOpen('');say('')}}>Cancel</button></div>
 </form>}</div>)}
 {message&&<p role="status">{message}</p>}</section>
}
