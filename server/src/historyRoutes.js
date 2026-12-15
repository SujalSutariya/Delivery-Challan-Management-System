import {db,getSettings,financialYear} from './database.js';
import {getChallan,validateChallan} from './challans.js';
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const latest=id=>db.prepare('SELECT COALESCE(MAX(revision_number),0) AS n FROM challan_revisions WHERE challan_id=?').get(id).n;
const audit=(id,type,reason)=>db.prepare('INSERT INTO audit_events(entity_type,entity_id,event_type,details_json) VALUES (?,?,?,?)').run('challan',id,type,JSON.stringify({reason}));
const snapshot=(record,reason)=>db.prepare('INSERT INTO challan_revisions(challan_id,revision_number,snapshot_json,reason) VALUES (?,?,?,?)').run(record.id,latest(record.id)+1,JSON.stringify(record),reason);
const reasonFor=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>1000)fail('Enter a reason (maximum 1000 characters)');return v.trim();};
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const mutate=db.transaction((id,body)=>{
 const old=getChallan(id);if(old.status!=='pending')fail('Only pending challans can be modified',409);
 if(!Number.isSafeInteger(body.version)||body.version!==latest(id))fail('Record has changed; reopen it and try again',409);
 const action=body.action;let reason;
 if(action==='edit'){
  reason=reasonFor(body.reason);const {data,items}=validateChallan(body.record,false);
  // Keep the issued number and financial year unchanged.
  if(financialYear(new Date(data.date+'T12:00:00'),Number(getSettings().financial_year_start_month||4))!==old.financial_year)fail('Challan date must remain within the original financial year');
  if(old.items.some(r=>['taxable_value_paise','tax_rate','tax_amount_paise'].some(k=>r[k]!=null)))fail('Records with financial data require a separate correction workflow',409);
  snapshot(old,reason);const keys=Object.keys(data);
  db.prepare(`UPDATE challans SET ${keys.map(k=>k+'=@'+k).join(',')},updated_at=CURRENT_TIMESTAMP WHERE id=@id`).run({...data,id});
  db.prepare('DELETE FROM challan_items WHERE challan_id=?').run(id);
  const insert=db.prepare('INSERT INTO challan_items(challan_id,line_number,description,hsn,qty,unit,product_id) VALUES (?,?,?,?,?,?,?)');items.forEach((r,i)=>insert.run(id,i+1,r.description,r.hsn,r.qty,r.unit,r.product_id));
 }else if(action==='complete'){
  const name=typeof body.receiver_name==='string'?body.receiver_name.trim():'';const date=body.received_date;
  const today=db.prepare("SELECT date('now','localtime') AS d").get().d;
  if(!name||name.length>250||!validDate(date)||date<old.date||date>today)fail('Enter receiver name and a valid received date between dispatch and today');
  reason='Delivery completed';snapshot(old,reason);db.prepare("UPDATE challans SET status='completed',receiver_name=?,received_date=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(name,date,id);
 }else if(action==='cancel'){
  reason=reasonFor(body.reason);snapshot(old,reason);db.prepare("UPDATE challans SET status='cancelled',cancellation_reason=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(reason,id);
 }else fail('Invalid action');
 audit(id,action,reason);return {...getChallan(id),version:latest(id)};
});
export function registerHistoryRoutes(app){
 app.get('/api/history', (req,res)=>{
  const q=String(req.query.search||'').trim().slice(0,100),status=String(req.query.status||''),fy=String(req.query.fy||'');
  const page=Math.max(1,Math.min(100000,Math.floor(Number(req.query.page)||1))),size=25;
  if(status&&!['draft','pending','completed','cancelled'].includes(status))fail('Invalid status');if(fy&&!/^\d{2}-\d{2}$/.test(fy))fail('Invalid financial year');
  const where=["(COALESCE(challan_number,'') LIKE ? OR customer_name LIKE ? OR COALESCE(vehicle_number,'') LIKE ? OR date LIKE ?)"];
  const args=Array(4).fill('%'+q+'%');if(status){where.push('status=?');args.push(status);}if(fy){where.push('financial_year=?');args.push(fy);}
  const clause=' WHERE '+where.join(' AND ');const total=db.prepare('SELECT COUNT(*) AS n FROM challans'+clause).get(...args).n;
  const rows=db.prepare('SELECT id,challan_number,date,customer_name,vehicle_number,status FROM challans'+clause+' ORDER BY id DESC LIMIT ? OFFSET ?').all(...args,size,(page-1)*size);
  const years=db.prepare('SELECT DISTINCT financial_year FROM challans WHERE financial_year IS NOT NULL ORDER BY financial_year DESC').all().map(r=>r.financial_year);res.json({rows,total,page,size,years});
 });
 app.get('/api/history/:id/revisions',(req,res)=>{const id=Number(req.params.id);getChallan(id);res.json({version:latest(id),revisions:db.prepare('SELECT revision_number,snapshot_json,reason,changed_at FROM challan_revisions WHERE challan_id=? ORDER BY revision_number DESC').all(id).map(({snapshot_json,...r})=>({...r,snapshot:JSON.parse(snapshot_json)}))});});
 app.post('/api/history/:id/action',(req,res)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<1)fail('Invalid ID');if(!req.body||typeof req.body!=='object')fail('Invalid request');res.json(mutate.immediate(id,req.body));});
}
