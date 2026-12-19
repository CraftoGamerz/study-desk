import pkg from '../package.json' with {type:'json'};
export const version=pkg.version;
export function newer(candidate,installed=version){
 if(typeof candidate!=='string'||!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(candidate))return false;
 const current=installed.split('.').map(Number);
 for(const [i,n] of candidate.split('.').map(Number).entries()){
  if(n!==current[i])return n>current[i];
 }
 return false;
}
