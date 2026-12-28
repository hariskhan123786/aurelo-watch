const token=()=>localStorage.getItem('aurelo_admin_token')||'';
export async function api(path,opts={}){
  const res=await fetch('/api'+path,{...opts,headers:{'Content-Type':'application/json',
    ...(opts.admin?{Authorization:'Bearer '+token()}:{}),...(opts.headers||{})}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||'Request failed ('+res.status+')');
  return data;
}
export const money=n=>'$'+Number(n||0).toLocaleString('en-US');
export const imgUrl=(v,w=1600)=>!v?'':(/^https?:\/\//.test(v)?v:`https://images.unsplash.com/${v}?w=${w}&q=90&auto=format&fit=crop&crop=entropy`);
