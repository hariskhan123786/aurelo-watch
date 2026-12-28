// API smoke test against the handler directly (SQLite temp DB).
process.env.SQLITE_PATH='/tmp/aurelo-test-'+Date.now()+'.db';
const {default:handler}=await import('../api/index.js');
async function call(method,url,body,headers={}){
  const req={method,url,headers,body};
  let code,raw='';
  const res={setHeader(){},set statusCode(v){code=v},get statusCode(){return code},end(s){raw=s}};
  await handler(req,res);
  return {code,data:JSON.parse(raw||'{}')};
}
const assert=(c,m)=>{if(!c)throw new Error('FAIL: '+m);console.log('ok -',m)};
let r=await call('GET','/api/health');assert(r.code===200&&r.data.ok,'health '+r.data.database);
r=await call('GET','/api/products');assert(r.data.products.length===4,'seed products');
const tamper=await call('POST','/api/orders',{name:'Test User',phone:'+923001234567',city:'Quetta',address:'House 1 Street 2',pay:'cod',items:[{id:'meridian-41',qty:2,price:1}]});
assert(tamper.code===201&&tamper.data.order.total===24800,'server-side pricing ignores client price');
const ref=tamper.data.order.ref;
r=await call('POST','/api/bookings',{name:'Test User',phone:'+923001234567',serviceId:'private-viewing',productId:'noir-chrono',quantity:1,date:new Date(Date.now()+864e5).toISOString().slice(0,10),time:'3:00 PM'});
assert(r.code===201,'booking created');
r=await call('GET','/api/orders');assert(r.code===401,'admin required');
r=await call('POST','/api/admin/login',{username:'admin',password:'wrong'});assert(r.code===401,'bad login rejected');
r=await call('POST','/api/admin/login',{username:'admin',password:process.env.ADMIN_PASSWORD||'testpass123'});assert(r.code===200&&r.data.token,'admin login');
const auth={authorization:'Bearer '+r.data.token};
r=await call('GET','/api/orders',null,auth);assert(r.data.orders.length===1,'admin sees order');
r=await call('PATCH','/api/orders/'+ref,{status:'Confirmed'},auth);assert(r.code===200,'status update');
r=await call('GET','/api/admin/stats',null,auth);assert(r.data.revenue===24800,'stats revenue');
console.log('ALL API TESTS PASSED');
