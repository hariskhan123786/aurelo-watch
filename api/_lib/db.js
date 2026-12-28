// AURELO backend data layer.
// Production persistence: set DATABASE_URL (Neon/Supabase Postgres) on Vercel.
// Local development: SQLite file via node:sqlite (zero setup).
// Vercel without DATABASE_URL: SQLite in /tmp (functional demo, resets on cold start).
import fs from 'node:fs';
import path from 'node:path';

export const SEED_PRODUCTS = [
  {id:'meridian-41',name:'Meridian 41',desc:'Automatic · Gold case',price:12400,ref:'Ref. A-214',specs:'41mm case · 72h reserve · Sapphire crystal · 50m water resistance',img:'photo-1522312346375-d1a52e2b99b3',stock:12},
  {id:'noir-chrono',name:'Noir Chrono',desc:'Chronograph · DLC steel',price:8950,ref:'Ref. N-300',specs:'42mm case · Chronograph · Ceramic bezel · 100m water resistance',img:'photo-1547996160-81dfa63595aa',stock:9},
  {id:'heritage-36',name:'Heritage 36',desc:'Manual wind · Leather',price:6300,ref:'Ref. H-036',specs:'36mm case · Hand-wound · Leather strap · Exhibition case back',img:'photo-1526045431048-f857369baa09',stock:15},
  {id:'abyss-diver',name:'Abyss Diver',desc:'300m · Ceramic bezel',price:9700,ref:'Ref. D-300',specs:'43mm case · 300m depth · Ceramic bezel · Helium escape valve',img:'photo-1622434641406-a158123450f9',stock:7},
];
export const SERVICES = [
  {id:'private-viewing',name:'Private viewing',desc:'In-boutique appointment with our watchmaker',price:0},
  {id:'movement-service',name:'Movement service',desc:'Full overhaul, regulation & pressure test',price:450},
  {id:'strap-fitting',name:'Strap fitting',desc:'Bracelet sizing and leather strap change',price:80},
  {id:'authentication',name:'Authentication',desc:'Certificate & provenance report',price:150},
];

let dbPromise;
export function db(){ if(!dbPromise) dbPromise = init(); return dbPromise; }

async function init(){
  if(process.env.DATABASE_URL){
    const {default:pg} = await import('pg');
    const pool = new pg.Pool({connectionString:process.env.DATABASE_URL, ssl:{rejectUnauthorized:false}, max:3});
    const query = async (sql,params=[])=>{let i=0;const s=sql.replace(/\?/g,()=>'$'+(++i));return (await pool.query(s,params)).rows;};
    await migrate(query,'postgres');
    return {kind:'postgres',query};
  }
  const {DatabaseSync} = await import('node:sqlite');
  const file = process.env.SQLITE_PATH || (process.env.VERCEL ? '/tmp/aurelo.db' : path.join(process.cwd(),'aurelo.db'));
  try{fs.mkdirSync(path.dirname(file),{recursive:true});}catch{}
  const sqlite = new DatabaseSync(file);
  const query = async (sql,params=[])=>{
    const stmt = sqlite.prepare(sql);
    if(/^\s*(select|pragma)/i.test(sql)) return stmt.all(...params);
    stmt.run(...params); return [];
  };
  await migrate(query,'sqlite');
  return {kind:process.env.VERCEL?'sqlite-tmp':'sqlite',query};
}

async function migrate(query,kind){
  const json = kind==='postgres'?'JSONB':'TEXT';
  const ts = kind==='postgres'?'TIMESTAMPTZ DEFAULT now()':'TEXT DEFAULT (datetime(\'now\'))';
  await query(`CREATE TABLE IF NOT EXISTS aurelo_products(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT,price INTEGER NOT NULL,ref TEXT,specs TEXT,img TEXT,stock INTEGER DEFAULT 10,sort_order INTEGER DEFAULT 99,created_at ${ts})`);
  await query(`CREATE TABLE IF NOT EXISTS aurelo_orders(ref TEXT PRIMARY KEY,items ${json} NOT NULL,total INTEGER NOT NULL,name TEXT NOT NULL,phone TEXT NOT NULL,city TEXT NOT NULL,address TEXT NOT NULL,pay TEXT NOT NULL,status TEXT DEFAULT 'New',created_at ${ts})`);
  await query(`CREATE TABLE IF NOT EXISTS aurelo_bookings(ref TEXT PRIMARY KEY,name TEXT NOT NULL,phone TEXT NOT NULL,service TEXT NOT NULL,product_id TEXT,product TEXT,price INTEGER DEFAULT 0,quantity INTEGER DEFAULT 1,date TEXT NOT NULL,time TEXT NOT NULL,status TEXT DEFAULT 'New',created_at ${ts})`);
  const rows = await query('SELECT COUNT(*) AS c FROM aurelo_products');
  if(Number(rows[0].c)===0){
    let so=0;for(const p of SEED_PRODUCTS)
      await query('INSERT INTO aurelo_products(id,name,description,price,ref,specs,img,stock,sort_order) VALUES(?,?,?,?,?,?,?,?,?)',
        [p.id,p.name,p.desc,p.price,p.ref,p.specs,p.img,p.stock,++so]);
  }
}
export const parseItems = v => typeof v==='string' ? JSON.parse(v) : v;
