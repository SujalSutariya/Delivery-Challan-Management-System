import express from 'express';
import {createServer} from 'node:https';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
const enabled=()=>process.env.SPI_LAN==='1';
const origin=()=>`https://${process.env.SPI_LAN_IP}:4000`;
export function lanGuard(req,res,next){
 if(!enabled())return next();
 if(req.headers.host!==`${process.env.SPI_LAN_IP}:4000` || (req.headers.origin && req.headers.origin!==origin()) || req.headers['sec-fetch-site']==='cross-site')return res.status(403).send('Untrusted network address');
 next();
}
export function registerLanFrontend(app){
 if(!enabled())return;
 const dist=fileURLToPath(new URL('../../client/dist/',import.meta.url));
 app.use('/api',(_req,res)=>res.status(404).json({error:'API route not found'}));
 app.use(express.static(dist,{index:'index.html',setHeaders(res,path){if(path.endsWith('index.html'))res.setHeader('Cache-Control','no-store');}}));
}
export function startSpiServer(app,port){
 if(!enabled())return app.listen(port,'127.0.0.1',()=>console.log(`SPI API http://127.0.0.1:${port}`));
 const server=createServer({pfx:readFileSync(process.env.SPI_LAN_PFX),passphrase:process.env.SPI_LAN_PFX_PASSWORD,minVersion:'TLSv1.2'},app);
 server.on('error',e=>{console.error('SPI LAN startup:',e.message);process.exit(1);});
 return server.listen(4000,process.env.SPI_LAN_IP,()=>{
  console.log(`SPI LAN: ${origin()} — keep this window open.`);
  if(process.platform==='win32')execFile(join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-Command',`Start-Process '${origin()}'`],{windowsHide:true},()=>{});
 });
}
