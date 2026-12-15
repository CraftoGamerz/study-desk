// YouTube may report the preferred rate while its media element has reset.
// A distinct supported-rate transition prevents an equal-value setter no-op.
export function createRateRestorer({player,preferred,invalidate,schedule=setTimeout,cancel=clearTimeout,now=Date.now}) {
 let timers=[],disposed=false,guardUntil=0;
 const clear=()=>{timers.forEach(cancel);timers=[];};
 const write=force=>{
  if(disposed)return;
  const target=preferred(),available=player.getAvailablePlaybackRates();
  if(!available.includes(target))return;
  invalidate();guardUntil=now()+1200;
  if(force){const alternate=available.find(r=>r!==target);if(alternate!==undefined)player.setPlaybackRate(alternate);}
  player.setPlaybackRate(target);
 };
 return {
  restore(){clear();write(true);timers=[150,600].map(ms=>schedule(()=>write(true),ms));},
  correcting(){return now()<guardUntil;},
  dispose(){disposed=true;clear();}
 };
}
