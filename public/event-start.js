// Check the absolute event time, including after a tab resumes from sleep.
export function waitForEventStart(startAt,onStart,{now=Date.now,every=setInterval,stop=clearInterval}={}){
  if(!Number.isFinite(startAt))return ()=>{};
  let active=true;
  const timer=every(()=>{
    if(!active||now()<startAt)return;
    active=false;stop(timer);onStart();
  },1000);
  return ()=>{active=false;stop(timer);};
}
