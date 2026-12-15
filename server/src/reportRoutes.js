import { db } from './database.js';

const bad=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const col=(key,label,width=20)=>({key,label,width});
const definitions={
 dispatch:{title:'Dispatch register',columns:[col('challan_number','Challan No.',24),col('date','Dispatch date',15),col('financial_year','Financial year',15),col('customer_name','Customer',36),col('delivery_address','Delivery site',42),col('vehicle_number','Vehicle',18),col('total_packages','Packages',12),col('status','Delivery status',18),col('receiver_name','Receiver',24),col('received_date','Received date',16),col('cancellation_reason','Cancellation reason',36)],sql:`SELECT c.id,printf('%02d',c.serial_number) AS challan_number,c.date,c.financial_year,c.customer_name,c.delivery_address,c.vehicle_number,c.total_packages,c.status,c.receiver_name,c.received_date,c.cancellation_reason FROM challans c WHERE $where ORDER BY c.date DESC,c.id DESC`},
 customer:{title:'Customer-wise dispatch',columns:[col('customer_name','Customer',38),col('issued','Issued challans'),col('pending','Pending'),col('completed','Completed'),col('cancelled','Cancelled'),col('last_date','Last issued date',18)],sql:`SELECT c.customer_name,COUNT(*) AS issued,SUM(c.status='pending') AS pending,SUM(c.status='completed') AS completed,SUM(c.status='cancelled') AS cancelled,MAX(c.date) AS last_date FROM challans c WHERE $where GROUP BY c.customer_name ORDER BY c.customer_name COLLATE NOCASE,c.customer_name`},
 product:{title:'Product-wise dispatch',columns:[col('description','Description of goods',46),col('hsn','HSN',15),col('unit','Unit',15),col('quantity','Quantity dispatched',23),col('challans','Challans',15)],sql:`SELECT i.description,COALESCE(i.hsn,'') AS hsn,i.unit,SUM(i.qty) AS quantity,COUNT(DISTINCT c.id) AS challans FROM challans c JOIN challan_items i ON i.challan_id=c.id WHERE $where AND c.status IN ('pending','completed') GROUP BY i.description,COALESCE(i.hsn,''),i.unit ORDER BY i.description COLLATE NOCASE,i.description,hsn,i.unit`},
 status:{title:'Delivery status summary',columns:[col('status','Delivery status',25),col('challans','Challans',20)],sql:`SELECT c.status,COUNT(*) AS challans FROM challans c WHERE $where GROUP BY c.status ORDER BY c.status`},
 materials:{title:'Material dispatch detail',columns:[col('challan_number','Challan No.',24),col('date','Dispatch date',15),col('financial_year','Financial year',15),col('customer_name','Customer',32),col('line_number','Sr.',10),col('description','Description of goods',46),col('hsn','HSN',15),col('qty','Quantity',15),col('unit','Unit',12),col('status','Delivery status',18)],sql:`SELECT c.id,printf('%02d',c.serial_number) AS challan_number,c.date,c.financial_year,c.customer_name,i.line_number,i.description,i.hsn,i.qty,i.unit,c.status FROM challans c JOIN challan_items i ON i.challan_id=c.id WHERE $where AND c.status IN ('pending','completed') ORDER BY c.date DESC,c.id DESC,i.line_number`}
};
export function parseReport(q){
 const type=q.type??'dispatch',from=q.from,to=q.to,status=q.status??'',search=q.search??'';
 if(typeof type!=='string'||!Object.hasOwn(definitions,type))bad('Unknown report type');
 if(!validDate(from)||!validDate(to)||from>to)bad('Select a valid date range');
 if(!['','pending','completed','cancelled'].includes(status))bad('Invalid delivery status');
 if(typeof search!=='string'||search.length>150)bad('Search must be at most 150 characters');
 const conditions=["c.status <> 'draft'",'c.date BETWEEN ? AND ?'],params=[from,to];
 if(status){conditions.push('c.status=?');params.push(status);}
 if(search.trim()){conditions.push("(instr(lower(c.customer_name),lower(?))>0 OR instr(lower(COALESCE(c.challan_number,'')),lower(?))>0 OR instr(lower(COALESCE(c.vehicle_number,'')),lower(?))>0)");params.push(...Array(3).fill(search.trim()));}
 return {type,from,to,status,search,where:conditions.join(' AND '),params};
}
export const reportData=db.transaction((q,exportAll=false)=>{
 const f=parseReport(q),def=definitions[f.type],sql=def.sql.replace('$where',f.where);
 const summary=db.prepare(`SELECT COUNT(*) AS issued,COALESCE(SUM(c.status='pending'),0) AS pending,COALESCE(SUM(c.status='completed'),0) AS completed,COALESCE(SUM(c.status='cancelled'),0) AS cancelled FROM challans c WHERE ${f.where}`).get(...f.params);
 const total=db.prepare(`SELECT COUNT(*) AS n FROM (${sql})`).get(...f.params).n;
 const page=Number(q.page??1),size=50;
 if(!Number.isSafeInteger(page)||page<1||page>1000000)bad('Invalid page');
 if(exportAll&&total>50000)bad('Export exceeds 50,000 rows. Select a shorter date range.',413);
 const rows=exportAll?db.prepare(sql).all(...f.params):db.prepare(sql+' LIMIT ? OFFSET ?').all(...f.params,size,(page-1)*size);
 return {title:def.title,columns:def.columns,rows,total,page,size,summary,filters:{type:f.type,from:f.from,to:f.to,status:f.status,search:f.search}};
});
export async function makeWorkbook(data){
 let ExcelJS;
 try{({default:ExcelJS}=await import('exceljs'));}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND')bad('Excel export dependency missing. Install exceljs@4.4.0 in server.',503);throw e;}
 const book=new ExcelJS.Workbook();book.creator='Sujal Play Industries';
 const sheet=book.addWorksheet('Report',{views:[{state:'frozen',ySplit:5}]});
 sheet.columns=data.columns.map(c=>({key:c.key,width:c.width}));
 const end=data.columns.length;
 sheet.mergeCells(1,1,1,end);sheet.getCell('A1').value='Sujal Play Industries | '+data.title;sheet.getCell('A1').font={bold:true,size:16,color:{argb:'FFFFFFFF'}};sheet.getCell('A1').fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF75293F'}};sheet.getRow(1).height=28;
 sheet.mergeCells(2,1,2,end);sheet.getCell('A2').value=`Dispatch dates: ${data.filters.from} to ${data.filters.to} | Status: ${data.filters.status||'All issued'}`;
 sheet.mergeCells(3,1,3,end);sheet.getCell('A3').value=`Search: ${data.filters.search||'None'} | Rows: ${data.total}`;
 sheet.mergeCells(4,1,4,end);sheet.getCell('A4').value=['product','materials'].includes(data.filters.type)?'Drafts and cancelled quantities excluded. Units remain separate.':'Drafts excluded; cancelled records are not active dispatches.';
 const header=sheet.getRow(5);header.values=data.columns.map(c=>c.label);header.font={bold:true,color:{argb:'FFFFFFFF'}};header.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF75293F'}};header.height=22;
 for(const r of data.rows){const row=sheet.addRow(data.columns.map(c=>r[c.key]??''));row.alignment={vertical:'top',wrapText:true};for(const key of ['quantity','qty']){const i=data.columns.findIndex(c=>c.key===key);if(i>=0)row.getCell(i+1).numFmt='0.##########';}}
 sheet.autoFilter={from:{row:5,column:1},to:{row:Math.max(5,sheet.rowCount),column:end}};
 const overview=book.addWorksheet('Summary');overview.columns=[{width:34},{width:22}];overview.addRow(['Metric','Count']);for(const [label,key] of [['Issued challans','issued'],['Active dispatches','active'],['Pending','pending'],['Completed','completed'],['Cancelled','cancelled']])overview.addRow([label,key==='active'?data.summary.pending+data.summary.completed:data.summary[key]]);overview.getRow(1).font={bold:true};
 return book.xlsx.writeBuffer();
}
export function registerReportRoutes(app){
 app.get('/api/reports',(req,res)=>res.json(reportData(req.query)));
 app.get('/api/reports/export',async(req,res)=>{
  const data=reportData(req.query,true),buffer=await makeWorkbook(data);
  res.set('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.set('Content-Disposition',`attachment; filename="SPI-${data.filters.type}-${data.filters.from}-to-${data.filters.to}.xlsx"`);res.send(Buffer.from(buffer));
 });
}
