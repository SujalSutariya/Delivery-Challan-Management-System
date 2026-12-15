import {db,getSettings} from './database.js';
import {verifiedBackup} from './backupCore.js';
import {resolve,dirname,isAbsolute,join} from 'node:path';
import {mkdirSync,readdirSync,lstatSync,rmSync,realpathSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
const filename=/^SPI-(manual|auto)-\d{4}-\d{2}-\d{2}T\d{6}-[0-9a-f]{8}\.sqlite$/;
const defaultFolder=resolve(dirname(db.name),'backups');
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const day=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const stamp=()=>{const d=new Date();return day()+'T'+[d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join('');};
let running=false,lastError='';
function preferences(){const s=getSettings();return {folder:s.backup_folder||defaultFolder,automatic:s.backup_automatic!=='0',retentionDays:Number(s.backup_retention_days||0)};}
function entries(folder){mkdirSync(folder,{recursive:true});return readdirSync(folder,{withFileTypes:true}).filter(x=>x.isFile()&&filename.test(x.name)).map(x=>{const s=lstatSync(join(folder,x.name));return {name:x.name,bytes:s.size,createdAt:s.mtime.toISOString(),kind:x.name.startsWith('SPI-auto-')?'Automatic':'Manual'};}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));}
function state(){const config=preferences();return {...config,databasePath:resolve(db.name),backups:entries(config.folder),running,lastError};}
async function create(kind){if(running)fail('A backup is already running',409);running=true;try{const config=preferences();mkdirSync(config.folder,{recursive:true});const folder=realpathSync(config.folder);const name=`SPI-${kind}-${stamp()}-${randomUUID().slice(0,8)}.sqlite`;const result=await verifiedBackup(db,join(folder,name));lastError='';if(kind==='auto'&&config.retentionDays>0){const cutoff=Date.now()-config.retentionDays*86400000;for(const item of entries(folder)){if(item.kind==='Automatic'&&item.name!==name&&Date.parse(item.createdAt)<cutoff)rmSync(join(folder,item.name));}}return {name,...result};}catch(e){lastError=e.message;throw e;}finally{running=false;}}
async function tick(){try{const p=preferences();if(!running&&p.automatic&&!entries(p.folder).some(b=>b.name.startsWith('SPI-auto-'+day()+'T')))await create('auto');}catch(e){lastError=e.message;console.error('Automatic backup:',e.message);}}
export function registerBackupRoutes(app){
 app.get('/api/backups',(_req,res)=>res.set('Cache-Control','no-store').json(state()));
 app.put('/api/backups/preferences',(req,res)=>{if(running)fail('Wait for current backup to finish',409);const {folder,automatic,retentionDays}=req.body||{};if(typeof folder!=='string'||!folder.trim()||folder.length>500||!isAbsolute(folder.trim()))fail('Enter a valid absolute backup folder path');if(typeof automatic!=='boolean'||![0,7,30,90,365].includes(retentionDays))fail('Invalid backup preferences');const target=resolve(folder.trim());mkdirSync(target,{recursive:true});entries(target);db.transaction(()=>{const put=db.prepare('INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');for(const [k,v] of Object.entries({backup_folder:target,backup_automatic:automatic?'1':'0',backup_retention_days:String(retentionDays)}))put.run(k,v);}) .immediate();res.json(state());void tick();});
 app.post('/api/backups',async(req,res)=>{if(!req.is('application/json'))fail('JSON request required');const result=await create('manual');res.json(result);});
 const timer=setInterval(()=>void tick(),60000);timer.unref();void tick();
}
