import {openWorkspace} from './workspace.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,addDoc,getDocs,query,where,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {firebaseConfig} from './firebase-config.js';

const $=id=>document.getElementById(id);
const msg=s=>$('status').textContent=s;
const RUNTIME_URL='https://zenx-bot-host.onrender.com';

if(!firebaseConfig){
  msg('Configure firebase-config.js to enable registration.');
}else{
  const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
  const credentials=()=>[$('email').value.trim(),$('password').value];
  const run=fn=>async e=>{
    e?.preventDefault();
    try{msg('');await fn();}catch(err){msg(err.message);}
  };

  $('authform').onsubmit=run(()=>signInWithEmailAndPassword(auth,...credentials()));
  $('register').onclick=run(()=>createUserWithEmailAndPassword(auth,...credentials()));
  $('logout').onclick=run(()=>signOut(auth));

  async function checkRuntime(){
    const output=$('runtimeStatus');
    output.textContent='Checking Render runtime...';
    try{
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),12000);
      const response=await fetch(RUNTIME_URL+'/health',{method:'GET',cache:'no-store',signal:controller.signal});
      clearTimeout(timeout);
      if(!response.ok)throw new Error('HTTP '+response.status);
      const data=await response.json();
      if(data.ok!==true)throw new Error('Unexpected health response');
      output.textContent='🟢 Connected · ZENX Runtime is online';
      output.dataset.state='online';
    }catch(error){
      output.textContent='🟠 Runtime is waking up or unreachable. Tap Check again in a moment.';
      output.dataset.state='offline';
    }
  }
  $('checkRuntime').onclick=checkRuntime;

  async function load(user){
    const snap=await getDocs(query(collection(db,'bots'),where('ownerId','==',user.uid)));
    $('projects').replaceChildren();
    for(const d of snap.docs){
      const a=document.createElement('article');
      a.textContent=d.data().name+' · '+d.data().language+' · Draft ';
      const b=document.createElement('button');
      b.textContent='Open files';
      b.onclick=()=>openWorkspace(user.uid,d.id,d.data().name);
      a.append(b);
      $('projects').append(a);
    }
  }

  onAuthStateChanged(auth,async user=>{
    $('auth').hidden=!!user;
    $('dash').hidden=!user;
    $('logout').hidden=!user;
    if(!user){
      $('workspace').hidden=true;
      $('workspace').replaceChildren();
    }
    if(user){
      $('who').textContent=user.email;
      checkRuntime();
      try{await load(user);}catch(e){msg(e.message);}
    }
  });

  $('create').onsubmit=run(async()=>{
    const u=auth.currentUser;
    if(!u)throw Error('Sign in first');
    const name=$('name').value.trim();
    if(!name)return;
    await addDoc(collection(db,'bots'),{
      ownerId:u.uid,name,language:$('lang').value,status:'draft',createdAt:serverTimestamp()
    });
    $('name').value='';
    await load(u);
    msg('Project saved.');
  });
}
