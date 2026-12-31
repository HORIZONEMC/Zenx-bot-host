// Local project workspace. Files remain on this device, not on a hosting runtime.
const openDB=()=>new Promise((resolve,reject)=>{
 const r=indexedDB.open('zenx-workspace',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('files');
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
});
async function storage(mode,op){
 const db=await openDB();
 return new Promise((resolve,reject)=>{
 const tx=db.transaction('files',mode),r=op(tx.objectStore('files'));let value;
 r.onsuccess=()=>{value=r.result};tx.oncomplete=()=>{db.close();resolve(value)};
 tx.onerror=()=>{db.close();reject(tx.error)};
 });
}
export function openWorkspace(uid,id,name){
 const prefix=uid+'/'+id+'/';let current='';
 const root=document.getElementById('workspace');root.replaceChildren();root.hidden=false;
 const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n};
 const heading=el('h2',name+' — File manager');root.append(heading);
 root.append(el('p','Local workspace only. Files stay on this device; runtime is not connected.'));
 const list=el('div',''),editor=document.createElement('textarea'),status=el('p','');
 editor.rows=12;editor.style.width='100%';editor.placeholder='Select a file to edit';
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};return b};
 const refresh=async()=>{
 list.replaceChildren();
 const keys=await storage('readonly',s=>s.getAllKeys());
 for(const key of keys.filter(k=>typeof k==='string'&&k.startsWith(prefix))){
 const file=key.slice(prefix.length);
 list.append(button(file,async()=>{current=file;editor.value=await storage('readonly',s=>s.get(key))||'';status.textContent='Editing '+file}));
 }
 };
 const input=document.createElement('input');input.type='file';input.accept='.js,.ts,.py,.json,.txt,.md,.yml,.yaml,.env.example';
 input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>1024*1024)throw Error('Maximum 1 MB per file');const data=await f.text();await storage('readwrite',s=>s.put(data,prefix+f.name));await refresh();status.textContent='Uploaded locally: '+f.name;input.value=''}catch(e){status.textContent=e.message}};
 root.append(input,list,editor,button('Save file',async()=>{if(!current)throw Error('Select a file first');await storage('readwrite',s=>s.put(editor.value,prefix+current));status.textContent='Saved locally'}),button('New file',async()=>{const n=prompt('File name (e.g. index.js)');if(!n||!/^[-\w.]+$/.test(n)||n==='.'||n==='..')return;const key=prefix+n;if(await storage('readonly',s=>s.get(key))!==undefined)throw Error('File already exists');await storage('readwrite',s=>s.put('',key));await refresh();current=n;editor.value='';status.textContent='Created '+n}),button('Delete selected',async()=>{if(!current||!confirm('Delete '+current+'?'))return;await storage('readwrite',s=>s.delete(prefix+current));current='';editor.value='';await refresh();status.textContent='Deleted'}),status,button('Close workspace',()=>{root.hidden=true;root.replaceChildren()}));
 refresh().catch(e=>status.textContent=e.message);
}
