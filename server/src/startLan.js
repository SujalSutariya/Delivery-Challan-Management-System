import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import {verifyDeploymentDb} from './verifyDeploymentDb.js';
import Database from 'better-sqlite3';
const pointer=JSON.parse(readFileSync(new URL('../../deployment.lan.local.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
const config=JSON.parse(readFileSync(pointer.privateConfig,'utf8').replace(/^\uFEFF/,''));
const ips=Object.values(networkInterfaces()).flat().filter(x=>x&&x.family==='IPv4'&&!x.internal).map(x=>x.address);
if(!ips.includes(config.ip)||! /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(config.ip))throw Error('Configured private IP not present; rerun installer after fixing the reserved IP.');
if(!existsSync(new URL('../../client/dist/index.html',import.meta.url)))throw Error('Production build missing.');
console.log('Existing database:',config.databasePath,verifyDeploymentDb(config.databasePath));
const db=new Database(config.databasePath,{readonly:true,fileMustExist:true});
try{if(!db.prepare("SELECT id FROM spi_users WHERE role='admin' AND active=1").get())throw Error('Create administrator locally before LAN deployment.');}finally{db.close();}
Object.assign(process.env,{SPI_DB_PATH:config.databasePath,SPI_LAN:'1',SPI_LAN_IP:config.ip,SPI_LAN_PFX:config.pfx,SPI_LAN_PFX_PASSWORD:config.password,NODE_ENV:'production',PORT:'4000'});
await import('./index.js');
