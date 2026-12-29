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
      if(!snap.metadata.fromCache)records=[];
      merge(cloud.concat(pending()));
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
    card.id='requests';card.hidden=location.hash!=='#requests';
    const logo=document.querySelectorAll('header .head img')[1];
    logo.style.cursor='pointer';
    logo.onclick=()=>{card.hidden=!card.hidden;if(!card.hidden)card.scrollIntoView()};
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
    msg=document.createElement('p');sec.parentNode.insertBefore(msg,sec);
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
      syncAll().then(splitOld);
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
        if(document.getElementById('s').value.trim()!==s)return;
        if(!d.metadata.fromCache)records=records.filter(r=>+code4(r.memberCode)!==+s.slice(-4));
        merge(d.exists?Object.values(d.data().records||{}):[]);local()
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

  // प्रबंधक: पेमेंट लिस्ट देखें / डाउनलोड / हटाएँ, तारीख के क्रम में
  const pkey=p=>{
    const s=String(p||'').replace('अवधि नहीं मिली','').trim();
    const d=s.match(/\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/g);
    return d?d.slice(0,2).map(x=>x.split(/[.\/-]/).map((n,i)=>i===2?+n%100:+n).join('-')).join('_'):s.toLowerCase();
  };
  async function cloudBlob(x){
    const got=[];
    for(let i=0;i<x.parts;i++)got.push((await pdfs.doc(x.id).collection('parts').doc(String(i)).get()).data().b.toUint8Array());
    return new Blob([await pipe(new Blob(got),new DecompressionStream('gzip'))],{type:'application/pdf'});
  }
  const blobOf=x=>x.blob?Promise.resolve(x.blob):cloudBlob(x);
  async function view(x){
    const o=document.createElement('div');
    o.style.cssText='position:fixed;inset:0;z-index:998;background:#fff;overflow:auto;padding:8px';
    o.innerHTML='<button type="button" style="position:sticky;top:0;width:100%">⬅ बंद करें</button><p>खुल रही है…</p>';
    const [close,note]=o.children;close.onclick=()=>o.remove();document.body.appendChild(o);
    try{
      const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await (await blobOf(x)).arrayBuffer())}).promise;
      for(let p=1;p<=pdf.numPages&&o.isConnected;p++){
        const page=await pdf.getPage(p),vp=page.getViewport({scale:2}),c=document.createElement('canvas');
        c.width=vp.width;c.height=vp.height;c.style.cssText='width:100%;border-bottom:2px solid #ccc';
        o.appendChild(c);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      }
      note.remove();
    }catch(e){note.textContent='लिस्ट नहीं खुली। इंटरनेट जाँचें।'}
  }
  async function save(x){
    try{
      const a=document.createElement('a'),u=URL.createObjectURL(await blobOf(x));
      a.href=u;a.download=x.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
    }catch(e){say('डाउनलोड नहीं हुई।')}
  }
  async function removeList(x,all){
    if(!navigator.onLine||!auth.currentUser){alert('हटाने के लिए इंटरनेट और लॉगिन ज़रूरी है।');return}
    if(!confirm(x.period+' का भुगतान सभी किसानों से हटाएँ?'))return;
    const key=pkey(x.period),lists=all.filter(y=>pkey(y.period)===key);
    const wait=document.createElement('div');
    wait.style.cssText='position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.75);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;font-size:20px;padding:24px';
    wait.textContent='हट रहा है… रुकिए, पेज बंद न करें';
    document.body.appendChild(wait);
    try{
      // सभी किसानों के रिकॉर्ड और इस अवधि की हर PDF एक साथ हटें
      const ops=[];
      (await col.get({source:'server'})).forEach(d=>{
        const old=Object.entries(d.data().records||{}),keep=old.filter(([,r])=>pkey(r.period)!==key);
        if(keep.length===old.length)return;
        ops.push(b=>keep.length?b.update(d.ref,{records:Object.fromEntries(keep)}):b.delete(d.ref));
      });
      const farmers=ops.length;
      for(const y of lists){
        if(!y.id)continue;
        const ref=pdfs.doc(y.id);
        (await ref.collection('parts').get({source:'server'})).forEach(p=>ops.push(b=>b.delete(p.ref)));
        ops.push(b=>b.delete(ref));
      }
      for(let i=0;i<ops.length;i+=400){const b=db.batch();ops.slice(i,i+400).forEach(f=>f(b));await b.commit()}
      records=records.filter(r=>pkey(r.period)!==key);
      localStorage.setItem(KEY,JSON.stringify(records));
      localStorage.setItem(PKEY,JSON.stringify(pending().filter(r=>pkey(r.period)!==key)));
      const olds=(await getPdfArchive()).filter(y=>pkey(y.period)===key);
      const local=await openPdfDb();
      await new Promise((ok,no)=>{
        const tx=local.transaction(DB_STORE,'readwrite');
        olds.forEach(y=>tx.objectStore(DB_STORE).delete(y.id));
        tx.oncomplete=ok;tx.onerror=()=>no(tx.error);
      });
      await renderAdmin();
      alert(x.period+' हट गया। '+farmers+' किसानों के रिकॉर्ड से हटाया गया।');
    }catch(e){alert('नहीं हटा। कारण: '+(e.code||e.message))}
    finally{wait.remove()}
  }
  // एक अवधि की एक ही PDF
  window.Cloud.has=async p=>{
    const key=pkey(p);
    if(!key)return false;
    let list=[];
    try{(await pdfs.get()).forEach(d=>list.push(d.data()))}catch(e){}
    try{list=list.concat(await getPdfArchive())}catch(e){}
    return list.some(x=>pkey(x.period)===key);
  };
  // सदस्य सूची: पासवर्ड एक बार, फिर एडमिन लॉगिन से अपने आप (फ़ाइलों में पासवर्ड नहीं रहता)
  if(page){
    const secret=db.collection('private').doc('memberpw'),manual=window.unlock;
    const full=()=>members.length&&members[0].length>2;
    const hideBtn=()=>{const b=document.querySelector('#open > button.sec');if(b)b.hidden=!!full()};
    window.unlock=async function(){
      const pw=$id('pw').value.trim();
      await manual();
      if(full()&&$id('pwErr').textContent!=='पासवर्ड गलत है'){hideBtn();if(auth.currentUser)secret.set({pw}).catch(()=>say('पासवर्ड याद नहीं रखा गया। rules Publish करें।'))}
    };
    auth.onAuthStateChanged(async u=>{
      if(!u||u.email!==ADMIN){members=[];$id('list').innerHTML='';view(false);return}
      try{
        const d=await secret.get();
        if(d.exists){$id('pw').value=d.data().pw;await manual();hideBtn()}
      }catch(e){}
    });
  }
  // पहले से अपलोड PDF दोबारा पढ़कर दाना और शेयर अलग करें
  async function splitOld(){
    const old=r=>r.dana===undefined&&Number(r.deduction)>0;
    if(!navigator.onLine||!records.some(old))return;
    try{
      pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const fixed=[];
      for(const d of (await pdfs.get()).docs){
        const x={id:d.id,...d.data()},key=pkey(x.period);
        const need=new Map(records.filter(r=>old(r)&&pkey(r.period)===key).map(r=>[r.memberCode,r]));
        if(!need.size)continue;
        say(x.period+': दाना और शेयर अलग किए जा रहे हैं…');
        const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await (await cloudBlob(x)).arrayBuffer())}).promise;
        for(let p=1;p<=pdf.numPages;p++){
          const rows=[],items=(await (await pdf.getPage(p)).getTextContent()).items.filter(i=>i.str.trim()).sort((a,b)=>b.transform[5]-a.transform[5]);
          for(const i of items){
            const y=i.transform[5],last=rows[rows.length-1];
            if(last&&last.y-y<=3)last.items.push(i);else rows.push({y,items:[i]});
          }
          for(const row of rows){
            const n=parseLine(row.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' '),''),r=n&&need.get(n.memberCode);
            if(r&&Math.abs(n.deduction-r.deduction)<0.01){fixed.push({...r,dana:n.dana,share:n.share});need.delete(n.memberCode)}
          }
        }
      }
      if(fixed.length){merge(fixed);Cloud.push(fixed);say(fixed.length+' रिकॉर्ड में दाना और शेयर अलग हो गए।')}
    }catch(e){say('दाना और शेयर अलग नहीं हुए। इंटरनेट जाँचकर पेज दोबारा खोलें।')}
  }
  if(page){
    const ver=document.createElement('p');ver.textContent='संस्करण 16';ver.style.cssText='text-align:center;font-size:12px;opacity:.6';
    document.querySelector('main').appendChild(ver);
    const counts=window.renderAdmin;
    window.renderAdmin=async function(){
      await counts();
      const map=new Map();
      try{(await pdfs.get()).forEach(d=>map.set(d.id,{id:d.id,...d.data()}))}catch(e){}
      try{for(const x of await getPdfArchive())map.set(x.id,{...map.get(x.id),...x})}catch(e){}
      const have=new Set([...map.values()].map(x=>pkey(x.period)));
      for(const r of records){
        const k=pkey(r.period);
        if(have.has(k))continue;
        have.add(k);
        map.set('rec:'+k,{period:r.period,count:records.filter(y=>pkey(y.period)===k).length,onlyRecords:true});
      }
      const items=[...map.values()].sort((a,b)=>periodKey(b.period)-periodKey(a.period)),box=$id('pdfArchive');
      box.innerHTML=items.length?'':'<p class="muted">कोई लिस्ट नहीं है</p>';
      for(const x of items){
        const row=document.createElement('div');row.className='row';
        row.innerHTML=`<div><b>${esc(x.period)}</b><small>${esc(x.count)} रिकॉर्ड</small></div><button type="button">👁 देखें</button><button type="button" class="sec">⬇️</button><button type="button" class="red">हटाएँ</button>`;
        const [,v,dl,del]=row.children;
        if(x.onlyRecords)v.hidden=dl.hidden=true;
        v.onclick=()=>view(x);dl.onclick=()=>save(x);del.onclick=()=>removeList(x,items);
        box.appendChild(row);
      }
    };
  }
})();
