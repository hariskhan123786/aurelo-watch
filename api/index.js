import crypto from 'node:crypto';
import {db, SERVICES, parseItems} from './_lib/db.js';

const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
// No default credentials: admin login stays disabled until
// ADMIN_PASSWORD + AUTH_SECRET are set in the server environment.
const ADMIN_PASS = process.env.ADMIN_PASSWORD || '';
const SECRET = process.env.AUTH_SECRET || '';

const hits = new Map();
function rateLimit(req){
  const ip = (req.headers['x-forwarded-for']||'local').split(',')[0].trim();
  const now = Date.now(), arr = (hits.get(ip)||[]).filter(t=>now-t<60000);
  arr.push(now); hits.set(ip,arr);
  return arr.length <= 60;
}
const send=(res,code,obj)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(obj));};
const clean=(v,max=300)=>String(v??'').trim().slice(0,max);
const refGen=p=>p+'-'+crypto.randomBytes(3).toString('hex').toUpperCase();
function sign(payload){
  const body=Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig=crypto.createHmac('sha256',SECRET).update(body).digest('base64url');
  return body+'.'+sig;
}
function isAdmin(req){
  if(!SECRET)return false;
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');
  const [body,sig]=token.split('.'); if(!body||!sig)return false;
  const expect=crypto.createHmac('sha256',SECRET).update(body).digest('base64url');
  if(sig.length!==expect.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expect)))return false;
  try{const p=JSON.parse(Buffer.from(body,'base64url').toString());return p.role==='admin'&&p.exp>Date.now();}catch{return false;}
}
async function bodyJson(req){
  if(req.body && typeof req.body==='object')return req.body;
  const chunks=[];for await(const c of req)chunks.push(c);
  const raw=Buffer.concat(chunks).toString();return raw?JSON.parse(raw):{};
}

export default async function handler(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  try{
    if(!rateLimit(req))return send(res,429,{error:'Too many requests, please wait a minute.'});
    const url=new URL(req.url,'http://localhost');
    const path=url.pathname.replace(/^\/api/,'')||'/';
    const method=req.method;
    const {kind,query}=await db();

    if(path==='/health'&&method==='GET')
      return send(res,200,{ok:true,service:'aurelo-api',database:kind,persistent:kind==='postgres'||kind==='sqlite'});

    if(path==='/services'&&method==='GET')return send(res,200,{services:SERVICES});

    if(path==='/products'&&method==='GET'){
      const rows=await query('SELECT * FROM aurelo_products ORDER BY sort_order ASC, created_at ASC, name ASC');
      return send(res,200,{products:rows.map(r=>({...r,desc:r.description}))});
    }
    if(path==='/admin/login'&&method==='POST'){
      if(!ADMIN_PASS||!SECRET)return send(res,503,{error:'Admin login is not configured yet.'});
      const b=await bodyJson(req);
      const okUser=clean(b.username,80)===ADMIN_USER;
      const a=Buffer.from(clean(b.password,200)),c=Buffer.from(ADMIN_PASS);
      const okPass=a.length===c.length&&crypto.timingSafeEqual(a,c);
      if(!okUser||!okPass)return send(res,401,{error:'Incorrect username or password.'});
      return send(res,200,{token:sign({role:'admin',exp:Date.now()+1000*60*60*12})});
    }

    if(path==='/orders'&&method==='POST'){
      const b=await bodyJson(req);
      const name=clean(b.name,120),phone=clean(b.phone,40),city=clean(b.city,80),address=clean(b.address,400);
      const pay=b.pay==='bank'?'bank':'cod';
      if(name.length<2)return send(res,400,{error:'Please enter your full name.'});
      if(phone.replace(/\D/g,'').length<7)return send(res,400,{error:'Please enter a valid phone / WhatsApp number.'});
      if(city.length<2)return send(res,400,{error:'Please enter your city.'});
      if(address.length<8)return send(res,400,{error:'Please enter a complete delivery address.'});
      if(!Array.isArray(b.items)||!b.items.length||b.items.length>20)return send(res,400,{error:'Your order is empty.'});
      // Server-side pricing: never trust client prices.
      const items=[];let total=0;
      for(const it of b.items){
        const qty=Math.max(1,Math.min(10,parseInt(it.qty)||1));
        const rows=await query('SELECT * FROM aurelo_products WHERE id=?',[clean(it.id,80)]);
        if(!rows.length)return send(res,400,{error:'A watch in your order is no longer available.'});
        const p=rows[0];
        if(Number(p.stock)<qty)return send(res,409,{error:`Only ${p.stock} left of ${p.name}.`});
        items.push({id:p.id,name:p.name,ref:p.ref,price:Number(p.price),img:p.img,qty});
        total+=Number(p.price)*qty;
      }
      const ref=refGen('ORD');
      await query('INSERT INTO aurelo_orders(ref,items,total,name,phone,city,address,pay,status) VALUES(?,?,?,?,?,?,?,?,?)',
        [ref,JSON.stringify(items),total,name,phone,city,address,pay,'New']);
      for(const it of items)await query('UPDATE aurelo_products SET stock=stock-? WHERE id=?',[it.qty,it.id]);
      return send(res,201,{order:{ref,items,total,name,phone,city,address,pay,status:'New'}});
    }

    if(path==='/bookings'&&method==='POST'){
      const b=await bodyJson(req);
      const name=clean(b.name,120),phone=clean(b.phone,40),date=clean(b.date,20),time=clean(b.time,20);
      const service=SERVICES.find(s=>s.id===b.serviceId)||SERVICES[0];
      const today=new Date().toISOString().slice(0,10);
      if(name.length<2)return send(res,400,{error:'Please enter your name.'});
      if(phone.replace(/\D/g,'').length<7)return send(res,400,{error:'Please enter a valid phone / WhatsApp number.'});
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today)return send(res,400,{error:'Please choose today or a future date.'});
      if(!time)return send(res,400,{error:'Please select a preferred time.'});
      let product=null;const qty=Math.max(1,Math.min(10,parseInt(b.quantity)||1));
      if(b.productId){
        const rows=await query('SELECT * FROM aurelo_products WHERE id=?',[clean(b.productId,80)]);
        if(rows.length)product=rows[0];
      }
      const ref=refGen('BK');
      const booking={ref,name,phone,service:service.name+(service.price?` — $${service.price}`:''),
        productId:product?.id||'',product:product?.name||'General private viewing',
        price:product?Number(product.price):0,quantity:qty,date,time,status:'New'};
      await query('INSERT INTO aurelo_bookings(ref,name,phone,service,product_id,product,price,quantity,date,time,status) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        [ref,name,phone,booking.service,booking.productId,booking.product,booking.price,qty,date,time,'New']);
      return send(res,201,{booking});
    }

    // ---- admin only below ----
    if(!isAdmin(req))return send(res,401,{error:'Admin login required.'});

    if(path==='/admin/stats'&&method==='GET'){
      const [o,b,p]=await Promise.all([
        query('SELECT COUNT(*) AS c, COALESCE(SUM(total),0) AS v FROM aurelo_orders'),
        query('SELECT COUNT(*) AS c FROM aurelo_bookings'),
        query('SELECT COUNT(*) AS c FROM aurelo_products')]);
      return send(res,200,{orders:Number(o[0].c),revenue:Number(o[0].v),bookings:Number(b[0].c),products:Number(p[0].c),database:kind});
    }
    if(path==='/orders'&&method==='GET'){
      const rows=await query('SELECT * FROM aurelo_orders ORDER BY created_at DESC');
      return send(res,200,{orders:rows.map(r=>({...r,items:parseItems(r.items)}))});
    }
    if(path==='/bookings'&&method==='GET'){
      const rows=await query('SELECT * FROM aurelo_bookings ORDER BY created_at DESC');
      return send(res,200,{bookings:rows.map(r=>({...r,productId:r.product_id}))});
    }
    const orderMatch=path.match(/^\/orders\/([\w-]+)$/);
    if(orderMatch&&method==='PATCH'){
      const b=await bodyJson(req);
      const status=['New','Confirmed','Shipped','Delivered','Cancelled'].includes(b.status)?b.status:null;
      if(!status)return send(res,400,{error:'Invalid status.'});
      const rows=await query('SELECT * FROM aurelo_orders WHERE ref=?',[orderMatch[1]]);
      if(!rows.length)return send(res,404,{error:'Order not found.'});
      if(status==='Cancelled'&&rows[0].status!=='Cancelled')
        for(const it of parseItems(rows[0].items))await query('UPDATE aurelo_products SET stock=stock+? WHERE id=?',[it.qty,it.id]);
      await query('UPDATE aurelo_orders SET status=? WHERE ref=?',[status,orderMatch[1]]);
      return send(res,200,{ok:true,status});
    }
    if(orderMatch&&method==='DELETE'){await query('DELETE FROM aurelo_orders WHERE ref=?',[orderMatch[1]]);return send(res,200,{ok:true});}
    const bookingMatch=path.match(/^\/bookings\/([\w-]+)$/);
    if(bookingMatch&&method==='PATCH'){
      const b=await bodyJson(req);
      const status=['New','Confirmed','Completed','Cancelled'].includes(b.status)?b.status:null;
      if(!status)return send(res,400,{error:'Invalid status.'});
      await query('UPDATE aurelo_bookings SET status=? WHERE ref=?',[status,bookingMatch[1]]);
      return send(res,200,{ok:true,status});
    }
    if(bookingMatch&&method==='DELETE'){await query('DELETE FROM aurelo_bookings WHERE ref=?',[bookingMatch[1]]);return send(res,200,{ok:true});}

    if(path==='/products'&&method==='POST'){
      const b=await bodyJson(req);
      const name=clean(b.name,120),price=parseInt(b.price);
      if(name.length<2||!(price>0))return send(res,400,{error:'A name and valid price are required.'});
      const id=clean(b.id,80)||('p-'+crypto.randomBytes(3).toString('hex'));
      await query('INSERT INTO aurelo_products(id,name,description,price,ref,specs,img,stock) VALUES(?,?,?,?,?,?,?,?)',
        [id,name,clean(b.desc,200),price,clean(b.ref,80)||'Ref. AURELO',clean(b.specs,400),clean(b.img,500),Math.max(0,parseInt(b.stock)||10)]);
      return send(res,201,{ok:true,id});
    }
    const prodMatch=path.match(/^\/products\/([\w-]+)$/);
    if(prodMatch&&method==='PUT'){
      const b=await bodyJson(req);
      const name=clean(b.name,120),price=parseInt(b.price);
      if(name.length<2||!(price>0))return send(res,400,{error:'A name and valid price are required.'});
      await query('UPDATE aurelo_products SET name=?,description=?,price=?,ref=?,specs=?,img=?,stock=? WHERE id=?',
        [name,clean(b.desc,200),price,clean(b.ref,80),clean(b.specs,400),clean(b.img,500),Math.max(0,parseInt(b.stock)||0),prodMatch[1]]);
      return send(res,200,{ok:true});
    }
    if(prodMatch&&method==='DELETE'){await query('DELETE FROM aurelo_products WHERE id=?',[prodMatch[1]]);return send(res,200,{ok:true});}

    return send(res,404,{error:'Not found.'});
  }catch(err){
    console.error(err);
    return send(res,500,{error:'Server error. Please try again.'});
  }
}
