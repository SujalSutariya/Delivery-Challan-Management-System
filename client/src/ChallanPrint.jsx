import {useEffect,useRef} from 'react';
export default function ChallanPrint({id,onClose}){
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>{if(dialog.open)dialog.close();};},[]);
 return <dialog ref={ref} onCancel={onClose} style={{width:'min(1100px,96vw)',height:'94vh',maxWidth:'none',maxHeight:'none',padding:0,border:'1px solid #ccc',borderRadius:10,margin:'auto',background:'#fff'}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'12px 16px',borderBottom:'1px solid #ddd'}}><strong>Delivery Challan — Print Preview</strong><button className="secondary" onClick={onClose}>Close</button></div><iframe title="Challan print preview" src={`/api/challans/${id}/print`} style={{width:'100%',height:'calc(100% - 62px)',border:0}}/></dialog>;
}
