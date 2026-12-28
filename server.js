// Local / self-hosted server: API + built React app + frame sequences.
import express from 'express';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import handler from './api/index.js';
const root=path.dirname(fileURLToPath(import.meta.url));
const app=express();
app.use(express.json({limit:'200kb'}));
app.all('/api/*',(req,res)=>handler(req,res));
app.use('/frames',express.static(path.join(root,'frames')));
app.use('/frames2',express.static(path.join(root,'frames2')));
app.use(express.static(path.join(root,'dist')));
app.get('*',(req,res)=>res.sendFile(path.join(root,'dist','index.html')));
const port=process.env.PORT||8787;
app.listen(port,()=>console.log('AURELO running at http://localhost:'+port));
