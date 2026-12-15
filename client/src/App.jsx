import Masters from './Masters.jsx';
import ChallanForm, { request } from './ChallanForm.jsx';
import { useEffect, useState } from 'react';
import { LayoutDashboard, FilePlus2, History, Users, Package, ChartColumn, Settings, Menu, Truck, FileText, CheckCircle2, Clock3 } from 'lucide-react';
const menu=[['Dashboard',LayoutDashboard],['New Challan',FilePlus2],['Challan History',History],['Customers',Users],['Products',Package],['Reports',ChartColumn],['Settings',Settings]];
const currencyCount=(n)=>new Intl.NumberFormat('en-IN').format(n ?? 0);
async function api(path){const r=await fetch(path);if(!r.ok)throw Error(`API error ${r.status}`);return r.json();}
export default function App(){
 const [page,setPage]=useState('Dashboard');const [collapsed,setCollapsed]=useState(false);
 const [stats,setStats]=useState(null);const [rows,setRows]=useState([]);
 const [preview,setPreview]=useState(null);const [settings,setSettings]=useState(null);
 const [record,setRecord]=useState(null);const [formKey,setFormKey]=useState(0);
 const refresh=()=>api('/api/dashboard').then(setStats).catch(e=>setError(e.message));
 const openRecord=async(id)=>{try{setRecord(await request('/api/challans/'+id));setFormKey(v=>v+1);setPage('New Challan');}catch(e){setError(e.message);}};
 const [search,setSearch]=useState('');const [error,setError]=useState('');
 useEffect(()=>{setError('');api('/api/dashboard').then(setStats).catch(e=>setError(e.message));api('/api/settings').then(setSettings).catch(e=>setError(e.message));api('/api/challans/next-preview').then(setPreview).catch(e=>setError(e.message));},[]);
 useEffect(()=>{if(page==='Challan History')api(`/api/challans?search=${encodeURIComponent(search)}`).then(setRows).catch(e=>setError(e.message));},[page,search]);
 const tiles=[['Total Challans',stats?.total,FileText],['Today’s Dispatches',stats?.today,Truck],['This Month',stats?.month,ChartColumn],['Pending Deliveries',stats?.pending,Clock3],['Completed Deliveries',stats?.completed,CheckCircle2]];
 return <div className="app-shell">
 <aside className={`sidebar ${collapsed?'narrow':''}`}><div className="brand"><span className="brand-mark">SPI</span>{!collapsed&&<span><strong>Sujal Play</strong><small>INDUSTRIES</small></span>}</div>
 <div className="nav-caption">{!collapsed&&'WORKSPACE'}</div><nav>{menu.map(([name,Icon])=><button key={name} className={`nav-link ${page===name?'selected':''}`} onClick={()=>{if(name==='New Challan'&&page!==name){setRecord(null);setFormKey(v=>v+1);}setPage(name)}} title={name}><Icon size={19}/>{!collapsed&&<span>{name}</span>}</button>)}</nav><div className="sidebar-bottom">{!collapsed&&<>Local edition <span className="online-dot"/> Offline ready</>}</div></aside>
 <div className="workspace"><header className="topbar"><button className="icon-button" onClick={()=>setCollapsed(v=>!v)} aria-label="Toggle sidebar"><Menu size={20}/></button><div className="top-title">Delivery Challan Management</div><div className="edition">SPI / OFFICE</div></header>
 <main className="content">
 {error&&<div className="error">Could not load data: {error}. Confirm the server is running on port 4000.</div>}
 {page==='Dashboard'&&<><div className="heading"><div><p className="eyebrow">OVERVIEW</p><h1>Dashboard</h1><p className="muted">Manage dispatch documentation in one place.</p></div><button className="primary" onClick={()=>{setRecord(null);setFormKey(v=>v+1);setPage('New Challan')}}>+ New Challan</button></div>
 <div className="cards">{tiles.map(([name,value,Icon])=><div className="stat" key={name}><div className="stat-head"><span>{name}</span><Icon size={20}/></div><strong>{stats?currencyCount(value):'—'}</strong><small>Saved local records</small></div>)}</div>
 <section className="panel"><div className="panel-head"><div><h2>Recent Challans</h2><p className="muted">Latest saved dispatches</p></div><button className="ghost" onClick={()=>setPage('Challan History')}>View all</button></div><ChallanTable rows={stats?.recent||[]} onOpen={openRecord}/></section></>}
 {page==='Challan History'&&<><div className="heading"><div><p className="eyebrow">RECORDS</p><h1>Challan History</h1><p className="muted">Search saved challans by number, customer, date or vehicle.</p></div></div><section className="panel"><div className="search-wrap"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search challans..." aria-label="Search challans"/></div><ChallanTable rows={rows} onOpen={openRecord}/></section></>}
 {page==='New Challan'&&<ChallanForm key={formKey} record={record} onSaved={refresh}/>}
 {page==='Settings'&&<><div className="heading"><div><p className="eyebrow">PREFERENCES</p><h1>System Settings</h1></div></div><section className="panel settings-list">{Object.entries(settings||{}).map(([key,value])=><div key={key}><span>{key.replaceAll('_',' ')}</span><strong>{value}</strong></div>)}<p className="muted">Read-only in Phase 1. Company addresses and GSTIN will only be entered from verified company records.</p></section></>}
 {page==='Customers'&&<Masters key="customers" kind="customers"/>}
 {page==='Products'&&<Masters key="products" kind="products"/>}
 {page==='Reports'&&<><div className="heading"><div><p className="eyebrow">MANAGEMENT</p><h1>{page}</h1></div></div><section className="panel upcoming"><Package size={30}/><h2>{page} module is on the roadmap</h2><p>The underlying database structure is included in Phase 1. Editing screens arrive in later phases.</p></section></>}
 </main></div></div>;
}
function ChallanTable({rows,onOpen}){return <div className="table-scroll"><table><thead><tr><th>Challan No.</th><th>Date</th><th>Customer</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.length?rows.map(r=><tr key={r.id}><td><strong>{r.challan_number||'Draft'}</strong></td><td>{r.date}</td><td>{r.customer_name}</td><td><span className="status">{r.status}</span></td><td><button className="ghost" onClick={()=>onOpen(r.id)}>{r.status==='draft'?'Resume':'View'}</button></td></tr>):<tr><td colSpan="5" className="empty">No saved challans yet. Create a challan to get started.</td></tr>}</tbody></table></div>}
