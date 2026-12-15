import {displayChallanNumber} from './challanNumber.js';
import {getChallan} from './challans.js';
import {companySettings} from './settingsRoutes.js';
import {renderChallan,printOptions} from './printTemplate.js';
function documentFor(req, toolbar){
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<1)throw Object.assign(new Error('Invalid challan ID'),{status:400});
 const record=getChallan(id);
 if(!record.challan_number)throw Object.assign(new Error('Save the challan before printing'),{status:409});
 const company=companySettings();
 const options=printOptions({...req.query,mode:req.query.mode??(company.print_mode==='pre-coloured-paper'?'paper':'colour')});
 return {record,options,html:renderChallan(record,company,options,toolbar)};
}
export function registerPrintRoutes(app){
 app.get('/api/challans/:id/print',(req,res)=>{const doc=documentFor(req,true);res.set('Cache-Control','no-store').type('html').send(doc.html);});
 app.get('/api/challans/:id/pdf',async(req,res)=>{
  const doc=documentFor(req,false);
  let browser;
  try {
   const {default:puppeteer}=await import('puppeteer');
   browser=await puppeteer.launch({headless:true});
   const page=await browser.newPage();
   await page.setContent(doc.html,{waitUntil:'load'});
   const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:false});
   const filename=`${displayChallanNumber(doc.record).replace(/[^a-zA-Z0-9_-]/g,'-')}-${doc.record.financial_year}-${doc.options.copy}.pdf`;
   res.set('Cache-Control','no-store').attachment(filename).type('application/pdf').send(Buffer.from(bytes));
  } catch(error){console.error('PDF generation failed:',error);if(!res.headersSent)res.status(500).json({error:'PDF generation failed. Check Puppeteer and its Chrome installation. Browser print remains available.'});}
  finally{if(browser)await browser.close().catch(console.error);}
 });
}
