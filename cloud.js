(function(){
  const cfg=window.FIREBASE_CONFIG;
  if(!window.firebase||!cfg||cfg.apiKey==='PASTE_HERE')return;
  firebase.initializeApp(cfg);
  const db=firebase.firestore(),auth=firebase.auth();
  db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
  const col=db.collection('members'),PKEY=KEY+'_pending';
  const code4=c=>('000'+c).slice(-4);
  const rid=r=>r.memberCode+'|'+r.period;
  const pid=r=>String(r.period||'na').replace(/[.~*\/\[\]]/g,'-');
  const pending=()=>{try{return JSON.parse(localStorage.getItem(PKEY)||'[]')}catch(e){return []}};
  let msg=null;
  const say=t=>{if(msg)msg.textContent=t};

  function merge(list){
    const m=new Map(records.map(r=>[rid(r),r]));
    for(const r of list)m.set(rid(r),r);
    records=[...m.values()];
    localStorage.setItem(KEY,JSON.stringify(records));
  }
  function flush(){
    const q=pending();
    if(!auth.currentUser||!q.length)return;
    const by={};
    for(const r of q)(by[code4(r.memberCode)]=by[code4(r.memberCode)]||{})[pid(r)]=r;
    // Firestore की अपनी कतार ऑफ़लाइन लिखावट सँभालती है
    for(const c in by)col.doc(c).set({records:by[c]},{merge:true})
      .catch(()=>say('क्लाउड पर सेव नहीं हुआ। एडमिन अनुमति (rules) जाँचें।'));
    localStorage.removeItem(PKEY);
  }
  window.Cloud={push(list){
    localStorage.setItem(PKEY,JSON.stringify(pending().concat(list)));
    if(auth.currentUser)flush();else say('क्लाउड पर भेजने के लिए लॉगिन करें।');
  }};

  async function syncAll(){
    flush();uploadPdfs();
    try{
      const snap=await col.get(),cloud=[];
      snap.forEach(d=>cloud.push(...Object.values(d.data().records||{})));
      const have=new Set(cloud.map(rid)),extra=records.filter(r=>!have.has(rid(r)));
      merge(cloud);
      if(extra.length&&!snap.metadata.fromCache)Cloud.push(extra);
      say(snap.metadata.fromCache?'ऑफ़लाइन: इंटरनेट आने पर सिंक होगा।':'क्लाउड से सिंक हो गया।');
      if(window.renderAdmin)renderAdmin();
    }catch(e){say('सिंक नहीं हुआ। यह खाता एडमिन है या नहीं, जाँचें।')}
  }

  const ADMIN='kchandramohan397@gmail.com';
  const $id=i=>document.getElementById(i);
  const page=$id('loginPage');
  if(page){
    const sec=$id('pdfFile').closest('section')||$id('pdfFile').parentNode;
    const card=document.createElement('section');card.className='card';
    card.innerHTML='<h2>📱 मोबाइल नंबर बदलने के अनुरोध</h2><div></div><p></p><button type="button" class="sec">लॉगआउट</button><h3>WhatsApp नंबर (जिस पर संदेश जाएगा)</h3><input type="tel" maxlength="10" inputmode="numeric"><button type="button">नंबर सेव करें</button>';
    card.id='requests';
    const [,list,status,out,,wa,save]=card.children;msg=status;
    const conf=db.collection('settings').doc('app');
    save.onclick=()=>{
      const n=wa.value.trim();
      if(!/^[6-9]\d{9}$/.test(n)){say('सही 10 अंक का नंबर लिखें');return}
      say('सेव हो रहा है…');
      conf.set({wa:'91'+n}).then(()=>say('WhatsApp नंबर सेव हो गया।')).catch(()=>say('सेव नहीं हुआ। rules Publish करें।'));
    };
    conf.onSnapshot(d=>{wa.value=(d.exists?d.data().wa:'919065526302').slice(2)},()=>{});
    sec.parentNode.insertBefore(card,sec);
    out.onclick=()=>auth.signOut();
    $id('loginBtn').onclick=()=>{
      const pw=$id('loginPw'),m=$id('loginMsg');
      if(!pw.value){m.textContent='पासवर्ड लिखें';return}
      m.textContent='जाँच हो रही है…';
      auth.signInWithEmailAndPassword(ADMIN,pw.value).then(()=>{pw.value='';m.textContent=''})
        .catch(e=>m.textContent=e.code==='auth/network-request-failed'?'इंटरनेट चालू करें।':'लॉगिन नहीं हुआ। पासवर्ड जाँचें।');
    };
    let stop=null;
    auth.onAuthStateChanged(u=>{
      const ok=!!u&&u.email===ADMIN;
      page.hidden=ok;
      if(stop){stop();stop=null}
      list.innerHTML='';
      if(!ok)return;
      syncAll();
      if(location.hash==='#requests')card.scrollIntoView();
      stop=db.collection('requests').orderBy('at','desc').limit(100).onSnapshot(snap=>{
        list.innerHTML=snap.empty?'<p>अभी कोई अनुरोध नहीं है</p>':'';
        snap.forEach(d=>{
          const r=d.data(),row=document.createElement('div');row.className='row';
          row.innerHTML=`<div><b>${esc(r.name||'नाम नहीं')} (${esc(r.code)})</b><small>${esc(r.mobile)} · ${new Date(r.at).toLocaleString('hi-IN')}</small></div><button type="button">कॉपी</button><button type="button" class="red">हटाएँ</button>`;
          const [,copy,del]=row.children;
          copy.onclick=()=>navigator.clipboard.writeText('Mpp code:- 41003\nMpp name:- Kolhua Thikaha\nBmc code:- 2041\nBmc name:- Chamanpur\nMember code:- '+r.code+'\nMob:- '+r.mobile+'\nSir mobile number Change kar dijiye').then(()=>copy.textContent='कॉपी हो गया');
          del.onclick=()=>{if(confirm('यह अनुरोध हटाएँ?'))d.ref.delete()};
          list.appendChild(row);
        });
      },()=>list.innerHTML='<p>अनुरोध नहीं खुले। rules दोबारा Publish करें।</p>');
    });
  }

  if($id('b'))db.collection('settings').doc('app').onSnapshot(d=>{
    if(d.exists&&/^91\d{10}$/.test(d.data().wa))localStorage.setItem('bapudham_wa',d.data().wa);
  },()=>{});

  // किसान का नंबर बदलने का अनुरोध: WhatsApp के साथ एक कॉपी Firebase पर
  const send=$id('b');
  if(send){
    const whatsapp=send.onclick;
    send.onclick=function(){
      whatsapp.call(this);
      const code=$id('m').value.trim(),mobile=$id('p').value.trim();
      if(!/^\d{1,4}$/.test(code)||!/^[6-9]\d{9}$/.test(mobile))return;
      db.collection('requests').add({code,mobile,name:M[('000'+code).slice(-4)]||'',at:Date.now()}).catch(()=>{});
    };
  }

  // किसान की खोज: पहले फ़ोन का डेटा, फिर क्लाउड से ताज़ा
  if(window.lookup){
    const local=window.lookup;
    window.lookup=async function(){
      local();
      const s=document.getElementById('s').value.trim();
      if(!/^\d{1,15}$/.test(s))return;
      try{
        const d=await col.doc(code4(s)).get();
        if(d.exists&&document.getElementById('s').value.trim()===s){merge(Object.values(d.data().records||{}));local()}
      }catch(e){}
    };
  }

  // पेमेंट PDF: gzip से छोटा करके, टुकड़ों में Firestore पर
  const pdfs=db.collection('pdfs'),SENT=KEY+'_pdfsent',PART=700000;
  const sent=()=>{try{return JSON.parse(localStorage.getItem(SENT)||'[]')}catch(e){return []}};
  const pipe=async(blob,s)=>new Uint8Array(await new Response(blob.stream().pipeThrough(s)).arrayBuffer());
  async function uploadPdfs(){
    if(!auth.currentUser)return;
    try{
      for(const x of await getPdfArchive()){
        if(sent().includes(x.id))continue;
        const z=await pipe(x.blob,new CompressionStream('gzip')),n=Math.ceil(z.length/PART);
        if(z.length>9000000){say(x.period+': PDF बहुत बड़ी है, क्लाउड पर नहीं गई।');continue}
        const b=db.batch(),ref=pdfs.doc(x.id);
        for(let i=0;i<n;i++)b.set(ref.collection('parts').doc(String(i)),{b:firebase.firestore.Blob.fromUint8Array(z.slice(i*PART,(i+1)*PART))});
        b.set(ref,{fileName:x.fileName,period:x.period,count:x.count,importedAt:x.importedAt,parts:n});
        say('PDF क्लाउड पर भेजी जा रही है…');
        b.commit().then(()=>{localStorage.setItem(SENT,JSON.stringify(sent().concat(x.id)));say('PDF वेबसाइट पर आ गई।')})
          .catch(()=>say('PDF अपलोड नहीं हुई। rules जाँचें।'));
      }
    }catch(e){say('PDF अपलोड नहीं हो पाई।')}
  }
  const saveLocal=window.savePdfArchive;
  window.savePdfArchive=async function(file,meta){await saveLocal(file,meta);uploadPdfs()};

  async function openCloudPdf(id,info,btn){
    btn.disabled=true;
    try{
      const got=[];
      for(let i=0;i<info.parts;i++)got.push((await pdfs.doc(id).collection('parts').doc(String(i)).get()).data().b.toUint8Array());
      const out=await pipe(new Blob(got),new DecompressionStream('gzip'));
      const a=document.createElement('a'),u=URL.createObjectURL(new Blob([out],{type:'application/pdf'}));
      a.href=u;a.download=info.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
    }catch(e){alert('PDF नहीं खुली। इंटरनेट जाँचें।')}
    btn.disabled=false;
  }
  const pay=document.getElementById('pay');
  if(pay){
    const list=document.createElement('div');pay.appendChild(list);
    pdfs.orderBy('importedAt','desc').onSnapshot(snap=>{
      list.innerHTML=snap.empty?'':'<h2>पेमेंट लिस्ट</h2>';
      snap.forEach(d=>{
        const btn=document.createElement('button');
        btn.type='button';btn.className='grey';btn.textContent='⬇️ '+d.data().period;
        btn.onclick=()=>openCloudPdf(d.id,d.data(),btn);
        list.appendChild(btn);
      });
    },()=>{});
  }
})();
