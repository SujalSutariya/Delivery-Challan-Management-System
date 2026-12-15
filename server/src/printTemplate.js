import {readFileSync} from 'node:fs';
import {displayChallanNumber} from './challanNumber.js';
const letterhead = 'data:image/png;base64,' + readFileSync(new URL('./assets/header.png',import.meta.url)).toString('base64');
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value||'') ? value.split('-').reverse().join('/') : value;
const copies = {original:['Original for Consignee','#fff'],duplicate:['Duplicate for Transporter','#fce1eb'],triplicate:['Triplicate for Consignor','#fff4bd']};
export function printOptions(query={}) {
 const copy=query.copy??'all', mode=query.mode??'colour';
 if(!['all',...Object.keys(copies)].includes(copy)||!['colour','paper'].includes(mode))throw Object.assign(new Error('Invalid print options'),{status:400});
 return {copy,mode};
}
const field=(label,value)=>`<div class="field"><b>${escape(label)}:</b> <span>${escape(value)}</span></div>`;
const pair=(a,b)=>[a,date(b)].filter(Boolean).join(' / ');
export function renderChallan(record, company, options, toolbar=true) {
 const {copy,mode}=options;
 const name='Sujal Play Industries';
 const number=displayChallanNumber(record);
 const chosen=copy==='all'?Object.keys(copies):[copy];
 const safeColour=(v,fallback)=>/^#[0-9a-fA-F]{6}$/.test(v||'')?v:fallback;
 const base=`/api/challans/${Number(record.id)}`;
 const query=`copy=${copy}&mode=${mode}`;
 const controls=toolbar?`<aside class="toolbar"><form method="get" action="${base}/print"><label>Copies <select name="copy">${[['all','All three copies'],...Object.entries(copies).map(([k,v])=>[k,v[0]])].map(([k,v])=>`<option value="${k}" ${copy===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Paper <select name="mode"><option value="colour" ${mode==='colour'?'selected':''}>Coloured backgrounds</option><option value="paper" ${mode==='paper'?'selected':''}>Pre-coloured paper</option></select></label><button type="submit">Apply</button></form><button type="button" onclick="window.print()">Print selected copies</button><a href="${base}/pdf?${query}" download>Download PDF</a></aside>`:'';
 const sections=chosen.map(key=>{const [label,defaultColor]=copies[key];const color=key==='original'?defaultColor:safeColour(company[key+'_colour'],defaultColor);const rows=record.items.map((r,i)=>`<tr><td>${i+1}</td><td>${escape(r.description)}</td><td>${escape(r.hsn)}</td><td>${escape(r.qty)}</td><td>${escape(r.unit)}</td></tr>`);while(rows.length<6)rows.push('<tr class="blank"><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>');return `<article class="copy" style="background:${mode==='colour'?color:'#fff'}">
 <header class="letterhead"><img src="${letterhead}" alt="Sujal Play Industries — company letterhead"></header>
 <h2 class="banner">DELIVERY CHALLAN</h2><div class="copy-label">${label}</div>${record.status==='cancelled'?'<div class="cancelled">CANCELLED — NOT VALID FOR DISPATCH</div>':''}
 <div class="details"><section><h3>Consignee Details</h3>${field('M/s',record.customer_name)}${field('Address',record.billing_address)}${field('Delivery Site',record.delivery_address)}${field('GSTIN',record.customer_gstin)}${field('Contact Person',record.contact_person)}${field('Contact No.',record.contact_number)}</section><section><h3>Dispatch Details</h3>${field('Challan No.',number)}${field('Challan Date',date(record.date))}${field('P.O. No. & Date',pair(record.po_number,record.po_date))}${field('Invoice No. & Date',pair(record.invoice_number,record.invoice_date))}${record.purpose?.trim()?field('Dispatch Purpose',record.purpose):''}${field('Place of Supply',record.place_of_supply)}</section></div>

 <table><colgroup><col style="width:8%"><col style="width:50%"><col style="width:17%"><col style="width:12%"><col style="width:13%"></colgroup><thead><tr class="table-label"><th colspan="5">${escape(number)} · ${label}</th></tr><tr><th>Sr.</th><th>Description of Goods</th><th>HSN</th><th>Qty.</th><th>Unit</th></tr></thead><tbody>${rows.join('')}</tbody></table>
 <section class="transport"><h3>Transportation Details</h3>${field('Transporter Name',record.transporter)}${field('Vehicle No.',record.vehicle_number)}${field('LR No.',record.lr_number)}${field('E-Way Bill No.',record.eway_bill_number)}${field('Total Packages',record.total_packages)}${field('Remarks',record.remarks)}</section>
 <section class="receipt"><p class="ack">We hereby acknowledge that all the products listed above have been received in good condition and as per the order.</p><footer><div><div>${field('Received By',record.receiver_name)}${field('Received Date',date(record.received_date))}</div><div class="sign">Receiver's Signature &amp; Stamp</div></div><div class="right"><b>For, ${escape(name)}</b><div class="sign">Authorized Signatory</div></div></footer></section></article>`;}).join('');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(number)} - Delivery Challan</title><style>
 @page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;font:11px Arial,sans-serif;color:#222;background:#e9e9ed} .copy{width:194mm;min-height:280mm;padding:7mm;margin:12px auto;box-shadow:0 2px 10px #0002;overflow-wrap:anywhere;print-color-adjust:exact;-webkit-print-color-adjust:exact}header{text-align:center;line-height:1.5;white-space:pre-wrap}header .company-logo{display:block;max-width:36mm;max-height:16mm;object-fit:contain;margin:0 auto 3px}header h1{font-size:23px;color:#82213e;margin:4px 0}.gst{color:#82213e}.banner{margin:10px 0 4px;background:#82213e;color:white;text-align:center;font-size:14px;padding:8px}.copy-label{text-align:right;font-weight:bold;margin:5px 0 9px}.details{display:grid;grid-template-columns:1fr 1fr;gap:8px}.details section,.transport{border:1px solid #777;padding:9px;min-width:0}h3{font-size:12px;margin:0 0 6px}.field{line-height:1.5;margin:2px 0;white-space:pre-wrap}    .letterhead {
    background: transparent;
    line-height: 0;
    break-inside: avoid;
    margin: 0;
    padding: 0;
}

.letterhead img {
    display: block;
    width: 100%;
    height: auto;
    background: transparent;
    object-fit: contain;
    margin: 0;
    padding: 0;
}.ack{font-size:11px;line-height:1.5;text-align:left;margin:10px 0 5px}.receipt{break-inside:avoid}table{margin-top:8px;width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #888;padding:6px;text-align:left;vertical-align:top;white-space:pre-wrap}th{background:#82213e;color:white}td:first-child,td:nth-child(4),td:nth-child(5){text-align:center}.table-label th{background:transparent;color:#333;font-size:9px;text-align:left}.blank td{height:27px}.transport{margin-top:12px}footer{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;break-inside:avoid}footer>div{display:flex;flex-direction:column;justify-content:space-between}.right{text-align:right}.sign{margin-top:46px;font-weight:bold}.cancelled{color:#a00;text-align:center;font-weight:bold}.toolbar{position:sticky;top:0;z-index:1;background:#fff;padding:12px;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;border-bottom:1px solid #ddd}.toolbar form{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.toolbar select,.toolbar button,.toolbar a{padding:7px;font:inherit;border:1px solid #999;border-radius:4px}.toolbar button,.toolbar a{background:#82213e;color:#fff;text-decoration:none;cursor:pointer}.toolbar select{background:#fff}.details section,.transport{break-inside:auto}thead{display:table-header-group}tr{break-inside:avoid}
 @media print{body{background:white}.toolbar{display:none!important}.copy{width:auto;margin:0;min-height:280mm;box-shadow:none;break-before:page}.copy:first-of-type{break-before:auto}}
 </style></head><body>${controls}${sections}</body></html>`;
}
