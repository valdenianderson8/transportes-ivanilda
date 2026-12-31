/* Transportes Ivanilda - aplicação conectada ao Supabase */
const SUPABASE_URL = "https://ajafhydrxhikupgrertf.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_UxRnBJAmfWNuip2dLrl-YA_EeeKPatD";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const money = (v) => Number(v || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const state = {trips:[],trucks:[],drivers:[],clients:[],page:"dashboard",user:null,companyId:null};
const today = new Date(); $("today").textContent = today.toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"});
const $err = e => { console.error(e); toast(e.message || "Não foi possível salvar. Verifique sua conexão e tente novamente."); };
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3000)}
function fmtDate(d){return d?new Date(d+"T12:00:00").toLocaleDateString("pt-BR"):"—"}
function tripReceived(t){return (t.receipts||[]).reduce((s,r)=>s+Number(r.amount||0),0)}
function tripPending(t){return Math.max(0,Number(t.freight||0)-tripReceived(t))}
function tripExpenses(t){return (t.expenses||[]).reduce((s,e)=>s+Number(e.amount||0),0)}
function expensePaid(e){return (e.payments||[]).reduce((s,p)=>s+Number(p.amount||0),0)}
function expensePending(e){return Math.max(0,Number(e.amount||0)-expensePaid(e))}
function allExpenses(){return state.trips.flatMap(t=>(t.expenses||[]).map(e=>({...e,trip:t})))}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){
 const totalFreight=state.trips.reduce((s,t)=>s+Number(t.freight||0),0), received=state.trips.reduce((s,t)=>s+tripReceived(t),0), expenses=allExpenses().reduce((s,e)=>s+Number(e.amount||0),0), pendingPay=allExpenses().reduce((s,e)=>s+expensePending(e),0);
 const cashIn=state.trips.flatMap(t=>t.receipts||[]).filter(r=>r.method!=="fuel").reduce((s,r)=>s+Number(r.amount||0),0), cashOut=allExpenses().flatMap(e=>e.payments||[]).filter(p=>p.payment_method!=="credit_fuel").reduce((s,p)=>s+Number(p.amount||0),0);
 $("cashBalance").textContent=money(cashIn-cashOut);$("toReceive").textContent=money(state.trips.reduce((s,t)=>s+tripPending(t),0));$("toPay").textContent=money(pendingPay);$("netResult").textContent=money(received-expenses);
 $("reportFreights").textContent=money(totalFreight);$("reportReceived").textContent=money(received);$("reportExpenses").textContent=money(expenses);$("reportProfit").textContent=money(received-expenses);$("pendingReceivable").textContent=money(state.trips.reduce((s,t)=>s+tripPending(t),0));$("pendingPayable").textContent=money(pendingPay);
 renderTrips();renderRecent();renderPending();renderFleet();$("syncStatus").textContent="● Sincronizado na nuvem";
}
function renderTrips(){const q=($("tripSearch")?.value||"").toLowerCase(),f=$("tripFilter")?.value||"all";const rows=state.trips.filter(t=>(`${t.number} ${t.origin} ${t.destination} ${t.clientName||""}`.toLowerCase().includes(q))).filter(t=>f==="all"||(f==="receivable"?tripPending(t)>0:tripPending(t)===0));
 if(!rows.length){$("tripList").innerHTML='<div class="empty-state">Nenhuma viagem encontrada. Cadastre a primeira viagem.</div>';return}
 $("tripList").innerHTML=`<table class="data-table"><thead><tr><th>Viagem / trecho</th><th>Data</th><th>Frete</th><th>Recebido</th><th>Pendente</th><th>Situação</th><th></th></tr></thead><tbody>${rows.slice().reverse().map(t=>`<tr><td><span class="route">Viagem ${esc(t.number)} · ${esc(t.origin)} → ${esc(t.destination)}</span><span class="subline">${esc(t.clientName||"Sem contratante")}</span></td><td>${fmtDate(t.date)}</td><td>${money(t.freight)}</td><td>${money(tripReceived(t))}</td><td>${money(tripPending(t))}</td><td><span class="status ${tripPending(t)===0?"ok":""}">${tripPending(t)===0?"Quitada":"A receber"}</span></td><td><button class="link-button" data-trip="${t.id}">Abrir</button></td></tr>`).join("")}</tbody></table>`;document.querySelectorAll("[data-trip]").forEach(b=>b.onclick=()=>openTrip(b.dataset.trip));}
function renderRecent(){const list=state.trips.slice(-5).reverse();$("recentTrips").innerHTML=list.length?list.map(t=>`<div class="simple-item"><div><b>Viagem ${esc(t.number)} · ${esc(t.origin)} → ${esc(t.destination)}</b><small>${fmtDate(t.date)} · ${esc(t.clientName||"")}</small></div><b>${money(t.freight)}</b></div>`).join(""):'<div class="empty-state">Nenhuma viagem cadastrada.</div>'}
function renderPending(){const r=state.trips.filter(t=>tripPending(t)>0);$("receivableList").innerHTML=r.length?r.map(t=>`<div class="pending-item"><div><b>Viagem ${esc(t.number)} · ${esc(t.origin)} → ${esc(t.destination)}</b><small>${esc(t.clientName||"")}</small></div><div><b>${money(tripPending(t))}</b><button class="link-button" data-trip="${t.id}">Registrar</button></div></div>`).join(""):'<div class="empty-state">Nenhum valor pendente.</div>';const p=allExpenses().filter(e=>expensePending(e)>0);$("payableList").innerHTML=p.length?p.map(e=>`<div class="pending-item"><div><b>${esc(e.description)} · Viagem ${esc(e.trip.number)}</b><small>${esc(e.category)}</small></div><div><b>${money(expensePending(e))}</b><button class="link-button" data-expense="${e.trip.id}:${e.id}">Pagar</button></div></div>`).join(""):'<div class="empty-state">Nenhuma despesa pendente.</div>';document.querySelectorAll("[data-trip]").forEach(b=>b.onclick=()=>openTrip(b.dataset.trip));document.querySelectorAll("[data-expense]").forEach(b=>b.onclick=()=>payExpense(b.dataset.expense));const attention=[...r.map(t=>`<div class="pending-item"><span>Viagem ${esc(t.number)} · ${esc(t.destination)}</span><b>${money(tripPending(t))}</b></div>`),...p.slice(0,4).map(e=>`<div class="pending-item"><span>${esc(e.description)} · Viagem ${esc(e.trip.number)}</span><b>${money(expensePending(e))}</b></div>`)];$("attentionList").innerHTML=attention.length?attention.slice(0,5).join(""):'<div class="empty-state">Nenhuma pendência registrada.</div>'}
function renderFleet(){
 const truckEl=$("truckList");
 truckEl.innerHTML=state.trucks.length?state.trucks.map(t=>`<div class="simple-item"><div><b>${esc(t.name)}</b><small>${esc(t.plate||"")}</small></div><div style="display:flex;align-items:center;gap:8px"><button type="button" class="link-button" data-edit-truck="${t.id}">Editar</button><button type="button" class="link-button danger" data-delete-truck="${t.id}">Excluir</button></div></div>`).join(""):'<div class="empty-state">Nenhum caminhão cadastrado.</div>';
 document.querySelectorAll("[data-edit-truck]").forEach(b=>b.onclick=()=>editTruck(b.dataset.editTruck));
 document.querySelectorAll("[data-delete-truck]").forEach(b=>b.onclick=()=>deleteTruck(b.dataset.deleteTruck));
 const driverEl=$("driverList");
 driverEl.innerHTML=state.drivers.length?state.drivers.map(d=>`<div class="simple-item"><div><b>${esc(d.name)}</b><small>${esc(d.phone||"")}</small></div><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span class="status ${d.active===false?"neutral":"ok"}">${d.active===false?"Inativo":"Ativo"}</span><button type="button" class="link-button" data-edit-driver="${d.id}">Editar</button><button type="button" class="link-button danger" data-delete-driver="${d.id}">Excluir</button></div></div>`).join(""):'<div class="empty-state">Nenhum motorista cadastrado.</div>';
 const clientEl=$("clientList");
 clientEl.innerHTML=state.clients.length?state.clients.map(c=>`<div class="simple-item"><div><b>${esc(c.name)}</b><small>${esc(c.document||"")}</small></div><div style="display:flex;align-items:center;gap:8px"><button type="button" class="link-button" data-edit-client="${c.id}">Editar</button><button type="button" class="link-button danger" data-delete-client="${c.id}">Excluir</button></div></div>`).join(""):'<div class="empty-state">Nenhum contratante cadastrado.</div>';
 document.querySelectorAll("[data-edit-driver]").forEach(b=>b.onclick=()=>editPerson("driver",b.dataset.editDriver));
 document.querySelectorAll("[data-delete-driver]").forEach(b=>b.onclick=()=>deletePerson("driver",b.dataset.deleteDriver));
 document.querySelectorAll("[data-edit-client]").forEach(b=>b.onclick=()=>editPerson("client",b.dataset.editClient));
 document.querySelectorAll("[data-delete-client]").forEach(b=>b.onclick=()=>deletePerson("client",b.dataset.deleteClient));
}
function editPerson(kind,id){
 const isDriver=kind==="driver", arr=isDriver?state.drivers:state.clients, person=arr.find(x=>x.id===id);
 if(!person)return;
 const table=isDriver?"drivers":"clients", title=isDriver?"motorista":"contratante", extraCol=isDriver?"phone":"document", extraLabel=isDriver?"Telefone":"CPF/CNPJ";
 const html=`<div class="form-grid"><div class="wide">${field(isDriver?"Nome do motorista":"Nome da empresa ou pessoa","name")}</div>${field(extraLabel,"extra","text",false)}${isDriver?field("Situação","active","text",true,[{value:"true",label:"Ativo"},{value:"false",label:"Inativo"}]):""}</div>`;
 showModal(`Editar ${title}`,html,async d=>{if(!d.name.trim()){toast("Informe o nome.");return false}const changes={name:d.name.trim(),[extraCol]:d.extra.trim()||null};if(isDriver)changes.active=d.active==="true";const {error}=await db.from(table).update(changes).eq("id",id).eq("company_id",state.companyId);if(error)throw error;await loadCloudData();toast(`${isDriver?"Motorista":"Contratante"} atualizado.`)});
 $("modalBody").querySelector('[name="name"]').value=person.name||"";
 $("modalBody").querySelector('[name="extra"]').value=person[extraCol]||"";
 if(isDriver)$("modalBody").querySelector('[name="active"]').value=person.active===false?"false":"true";
}
async function deletePerson(kind,id){
 const isDriver=kind==="driver",arr=isDriver?state.drivers:state.clients,person=arr.find(x=>x.id===id);if(!person)return;
 const table=isDriver?"drivers":"clients",label=isDriver?"motorista":"contratante";
 if(!confirm(`Excluir o ${label} "${person.name}"? Esta ação não pode ser desfeita.`))return;
 const {error}=await db.from(table).delete().eq("id",id).eq("company_id",state.companyId);
 if(error){if(error.code==="23503"||/foreign key/i.test(error.message||"")){toast(`Este ${label} está vinculado a uma viagem e não pode ser excluído. Preserve o histórico e, no caso do motorista, marque-o como inativo.`);return}throw error}
 await loadCloudData();toast(`${isDriver?"Motorista":"Contratante"} excluído.`)
}
function editTruck(id){const t=state.trucks.find(x=>x.id===id);if(!t)return;showModal("Editar caminhão",`<div class="form-grid"><div class="wide">${field("Identificação / modelo","name")}</div>${field("Placa","plate","text",false)}</div>`,async d=>{if(!d.name.trim()){toast("Informe a identificação do caminhão.");return false}const {error}=await db.from("trucks").update({name:d.name.trim(),plate:d.plate.trim()||null}).eq("id",id).eq("company_id",state.companyId);if(error)throw error;await loadCloudData();toast("Caminhão atualizado.")});$("modalBody").querySelector('[name="name"]').value=t.name||"";$("modalBody").querySelector('[name="plate"]').value=t.plate||""}
async function deleteTruck(id){const t=state.trucks.find(x=>x.id===id);if(!t)return;if(!confirm(`Excluir o caminhão "${t.name}"${t.plate?" - "+t.plate:""}? Esta ação não pode ser desfeita.`))return;const {error}=await db.from("trucks").delete().eq("id",id).eq("company_id",state.companyId);if(error){if(error.code==="23503"||/foreign key/i.test(error.message||"")){toast("Este caminhão está vinculado a uma viagem e não pode ser excluído.");return}throw error}await loadCloudData();toast("Caminhão excluído.")}

let brazilCities = null;
let brazilCitiesPromise = null;
async function loadBrazilCities(){
 if(brazilCities) return brazilCities;
 if(!brazilCitiesPromise){
  brazilCitiesPromise=fetch("https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome")
   .then(r=>{if(!r.ok)throw new Error("Não foi possível consultar a lista de municípios do IBGE.");return r.json()})
   .then(items=>{
    brazilCities=items.map(m=>{
     const uf=m.microrregiao?.mesorregiao?.UF?.sigla || m["regiao-imediata"]?.["regiao-intermediaria"]?.UF?.sigla || m["regiao-imediata"]?.UF?.sigla;
     return uf?`${m.nome} (${uf})`:m.nome;
    }).sort((a,b)=>a.localeCompare(b,"pt-BR"));
    return brazilCities;
   }).catch(err=>{brazilCitiesPromise=null;throw err});
 }
 return brazilCitiesPromise;
}
function cityField(label,name){return `<label class="field city-field">${label}<input name="${name}" type="text" placeholder="Digite o nome da cidade" autocomplete="off" required><div class="city-suggestions hidden" id="${name}Cities" role="listbox"></div><small class="muted">Sugestões de municípios do Brasil (cidade e UF).</small></label>`}
function normalizeCityText(value){
 return String(value||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
}
function bindCitySuggestions(){
 ["origin","destination"].forEach(name=>{
  const input=$("modalBody").querySelector(`[name="${name}"]`), list=document.getElementById(`${name}Cities`);
  if(!input||!list)return;
  let cities=[];
  let loading=false;
  const update=()=>{
   const q=normalizeCityText(input.value);
   if(!q||!cities.length){list.innerHTML="";list.classList.add("hidden");return;}
   const matches=cities.filter(city=>normalizeCityText(city).includes(q)).slice(0,30);
   list.innerHTML=matches.map(city=>`<button type="button" class="city-option" role="option">${esc(city)}</button>`).join("");
   list.classList.toggle("hidden",matches.length===0);
  };
  const ensureCities=async()=>{
   if(cities.length||loading)return;
   loading=true;
   try{cities=await loadBrazilCities();update();}
   catch(error){console.error("Falha ao carregar municípios do IBGE:",error);toast("Não foi possível carregar as sugestões. Verifique a internet.");}
   finally{loading=false;}
  };
  input.addEventListener("focus",ensureCities);
  input.addEventListener("input",()=>{if(cities.length)update();else ensureCities();});
  list.addEventListener("pointerdown",event=>{
   const option=event.target.closest(".city-option");if(!option)return;
   event.preventDefault();input.value=option.textContent;list.classList.add("hidden");list.innerHTML="";input.focus();
  });
  input.addEventListener("blur",()=>setTimeout(()=>list.classList.add("hidden"),180));
 });
}
function field(label,name,type="text",required=true,opts=null){return `<label class="field">${label}${opts?`<select name="${name}" ${required?"required":""}>${opts.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}</select>`:`<input name="${name}" type="${type}" ${required?"required":""} ${type==="number"?'min="0" step="0.01"':''}>`}</label>`}
function showModal(title,html,onSave){$("modalTitle").textContent=title;$("modalBody").innerHTML=html;$("modal").showModal();$("modalForm").onsubmit=async ev=>{ev.preventDefault();const data=Object.fromEntries(new FormData($("modalForm")).entries());try{if(await onSave(data)!==false){$("modal").close();render()}}catch(e){$err(e)}}}
function nextTripNumber(){return state.trips.reduce((m,t)=>Math.max(m,Number(t.number)||0),0)+1}
function newTrip(){
 const drivers=state.drivers.filter(x=>x.active!==false);
 const trucks=state.trucks.filter(x=>x.active!==false);
 const clients=state.clients;
 const selectField=(label,name,items,emptyLabel,format)=>`<label class="field">${label}<select name="${name}">${items.length===1?`<option value="${items[0].id}" selected>${esc(format(items[0]))}</option>`:`<option value="">${emptyLabel}</option>${items.map(x=>`<option value="${x.id}">${esc(format(x))}</option>`).join("")}`}</select></label>`;
 showModal("Cadastrar viagem",`<div class="form-grid">${field("Número da viagem","number","number")}${field("Data","date","date")}<div class="wide">${cityField("Origem","origin")}</div><div class="wide">${cityField("Destino","destination")}</div>${field("Valor total do frete (R$)","freight","number")}${selectField("Motorista","driverId",drivers,"Selecionar motorista",x=>x.name)}${selectField("Caminhão","truckId",trucks,"Selecionar caminhão",x=>`${x.name} ${x.plate||""}`)}${selectField("Contratante","clientId",clients,"Não informado",x=>x.name)}${field("Percentual do motorista (%)","driverPercent","number")}</div>`,async d=>{if(Number(d.freight)<=0){toast("Informe um frete maior que zero.");return false}const row={id:crypto.randomUUID(),company_id:state.companyId,trip_number:Number(d.number)||nextTripNumber(),trip_date:d.date,origin:d.origin,destination:d.destination,freight_amount:Number(d.freight),freight_total:Number(d.freight),driver_id:d.driverId||null,truck_id:d.truckId||null,client_id:d.clientId||null,driver_percent:Number(d.driverPercent||14)};const {error}=await db.from("trips").insert(row);if(error)throw error;await loadCloudData();toast("Viagem salva na nuvem.")});
 bindCitySuggestions();
 const n=$("modalBody").querySelector('[name="number"]');n.value=nextTripNumber();$("modalBody").querySelector('[name="date"]').value=new Date().toISOString().slice(0,10);$("modalBody").querySelector('[name="driverPercent"]').value=14;
}
function openTrip(id){const t=state.trips.find(x=>x.id===id);if(!t)return;const receipts=(t.receipts||[]).map(r=>`<div class="simple-item"><div><b>${esc(r.method==="fuel"?"Combustível":r.method==="pix"?"Pix":"Dinheiro")} · ${money(r.amount)}</b><small>${fmtDate(r.date)} ${esc(r.note||"")}</small></div><span class="status ok">Recebido</span></div>`).join("")||'<p class="muted small">Nenhum recebimento.</p>';const expenses=(t.expenses||[]).map(e=>`<div class="simple-item"><div><b>${esc(e.description)} · ${money(e.amount)}</b><small>${esc(e.category)} · Pago ${money(expensePaid(e))} · Falta ${money(expensePending(e))}</small></div><button class="link-button" data-pay="${e.id}">Registrar pagamento</button></div>`).join("")||'<p class="muted small">Nenhuma despesa.</p>';showModal(`Viagem ${t.number} · ${t.origin} → ${t.destination}`,`<p class="muted small">${fmtDate(t.date)} · ${esc(t.truckName)} · ${esc(t.driverName)} · ${esc(t.clientName)}</p><div class="metric-grid compact"><div class="metric"><span>Frete</span><strong>${money(t.freight)}</strong></div><div class="metric"><span>Falta receber</span><strong>${money(tripPending(t))}</strong></div></div><h3>Recebimentos</h3>${receipts}<button type="button" class="secondary" id="addReceipt">＋ Registrar recebimento</button><hr><h3>Despesas</h3>${expenses}<button type="button" class="secondary" id="addExpense">＋ Lançar despesa</button><p class="note">Motorista: ${t.driverPercent}% do frete = ${money(t.freight*t.driverPercent/100)}. Adiantamentos e pagamentos devem ser lançados nas despesas.</p>`,()=>true);$("addReceipt").onclick=()=>{$("modal").close();addReceipt(t.id)};$("addExpense").onclick=()=>{$("modal").close();addExpense(t.id)};document.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>{$("modal").close();payExpense(`${t.id}:${b.dataset.pay}`)})}
function addReceipt(tripId){const t=state.trips.find(x=>x.id===tripId);showModal("Registrar recebimento",`<div class="form-grid">${field("Data do recebimento","date","date")}${field("Valor recebido (R$)","amount","number")}${field("Forma de pagamento","method","text",true,[{value:"pix",label:"Pix / transferência"},{value:"cash",label:"Dinheiro"},{value:"fuel",label:"Combustível"}])}<div class="wide">${field("Observação","note","text",false)}</div></div><p class="note">Combustível recebido gera despesa compensatória automática, sem saída de caixa.</p>`,async d=>{const amount=Number(d.amount);if(amount<=0||amount>tripPending(t)+.001){toast("Confira o valor: não pode ultrapassar o saldo do frete.");return false}const {error}=await db.from("receipts").insert({company_id:state.companyId,trip_id:tripId,received_at:d.date,amount,method:d.method,payment_method:d.method==="pix"?"pix_transfer":d.method==="fuel"?"fuel":"cash",description:d.note||null});if(error)throw error;await loadCloudData();toast("Recebimento salvo.")});$("modalBody").querySelector('[name="date"]').value=new Date().toISOString().slice(0,10)}
function addExpense(tripId){const t=state.trips.find(x=>x.id===tripId);showModal("Lançar despesa",`<div class="form-grid">${field("Descrição","description")}${field("Categoria","category","text",true,[{value:"Motorista",label:"Motorista"},{value:"Adiantamento",label:"Adiantamento ao motorista"},{value:"Manutenção",label:"Manutenção"},{value:"Combustível",label:"Combustível"},{value:"Peças",label:"Peças"},{value:"Outras despesas",label:"Outras despesas"}])}${field("Valor total (R$)","amount","number")}${field("Data do lançamento","date","date")}<div class="wide">${field("Detalhes / observação","note","text",false)}</div></div><p class="note">Referência do motorista: ${money(t.freight*t.driverPercent/100)} (${t.driverPercent}%).</p>`,async d=>{if(Number(d.amount)<=0){toast("Informe um valor válido.");return false}const {error}=await db.from("expenses").insert({company_id:state.companyId,trip_id:tripId,expense_date:d.date,category:({"Motorista":"driver_commission","Adiantamento":"driver_advance","Manutenção":"maintenance","Combustível":"fuel","Peças":"parts","Outras despesas":"other"})[d.category],description:d.description,amount:Number(d.amount),notes:d.note||null});if(error)throw error;await loadCloudData();toast("Despesa salva.")});$("modalBody").querySelector('[name="date"]').value=new Date().toISOString().slice(0,10)}
function payExpense(key){const [tripId,expenseId]=key.split(":");const t=state.trips.find(x=>x.id===tripId),e=t?.expenses.find(x=>x.id===expenseId);if(!e)return;showModal("Registrar pagamento de despesa",`<p class="muted">${esc(e.description)} · Saldo pendente: <b>${money(expensePending(e))}</b></p><div class="form-grid">${field("Data do pagamento","date","date")}${field("Valor pago (R$)","amount","number")}${field("Forma de pagamento","method","text",true,[{value:"pix",label:"Pix / transferência"},{value:"cash",label:"Dinheiro"},{value:"other",label:"Outro"}])}</div>`,async d=>{const amount=Number(d.amount);if(amount<=0||amount>expensePending(e)+.001){toast("Confira o valor do pagamento.");return false}const {error}=await db.from("expense_payments").insert({company_id:state.companyId,expense_id:expenseId,paid_at:d.date,amount,payment_method:d.method==="pix"?"pix_transfer":"cash",description:null});if(error)throw error;await loadCloudData();toast("Pagamento salvo.")});$("modalBody").querySelector('[name="date"]').value=new Date().toISOString().slice(0,10)}
function addCadastro(kind){const map={truck:{title:"Novo caminhão",label:"Identificação / modelo",extra:"Placa",table:"trucks",extraCol:"plate",arr:state.trucks},driver:{title:"Novo motorista",label:"Nome do motorista",extra:"Telefone",table:"drivers",extraCol:"phone",arr:state.drivers},client:{title:"Novo contratante",label:"Nome da empresa ou pessoa",extra:"CPF/CNPJ (opcional)",table:"clients",extraCol:"document",arr:state.clients}};const m=map[kind];showModal(m.title,`<div class="form-grid"><div class="wide">${field(m.label,"name")}</div>${field(m.extra,"extra","text",false)}</div>`,async d=>{const {error}=await db.from(m.table).insert({company_id:state.companyId,name:d.name,[m.extraCol]:d.extra||null});if(error)throw error;await loadCloudData();toast("Cadastro salvo.")})}
async function loadCloudData(){const cid=state.companyId;const [tr,rc,ex,pm,tk,dr,cl]=await Promise.all([db.from("trips").select("*").eq("company_id",cid).order("trip_date"),db.from("receipts").select("*").eq("company_id",cid),db.from("expenses").select("*").eq("company_id",cid),db.from("expense_payments").select("*").eq("company_id",cid),db.from("trucks").select("*").eq("company_id",cid),db.from("drivers").select("*").eq("company_id",cid),db.from("clients").select("*").eq("company_id",cid)]);for(const x of [tr,rc,ex,pm,tk,dr,cl])if(x.error)throw x.error;state.trucks=tk.data;state.drivers=dr.data;state.clients=cl.data;state.trips=tr.data.map(t=>({id:t.id,number:t.trip_number,date:t.trip_date,origin:t.origin,destination:t.destination,freight:Number(t.freight_amount),driverId:t.driver_id,driverName:dr.data.find(x=>x.id===t.driver_id)?.name||"",truckId:t.truck_id,truckName:tk.data.find(x=>x.id===t.truck_id)?.name||"",clientId:t.client_id,clientName:cl.data.find(x=>x.id===t.client_id)?.name||"",driverPercent:Number(t.driver_percent),receipts:rc.data.filter(r=>r.trip_id===t.id).map(r=>({id:r.id,date:r.received_at,amount:Number(r.amount),method:r.method,note:r.description})),expenses:ex.data.filter(e=>e.trip_id===t.id).map(e=>({id:e.id,date:e.expense_date,description:e.description,category:e.category,amount:Number(e.amount),note:e.notes,linkedReceiptId:e.source_receipt_id,payments:pm.data.filter(p=>p.expense_id===e.id).map(p=>({id:p.id,date:p.paid_at,amount:Number(p.amount),method:p.payment_method}))}))}));render()}
async function enterApp(){const {data:m,error}=await db.from("company_members").select("company_id").eq("user_id",state.user.id).limit(1).maybeSingle();if(error)throw error;if(!m){await db.auth.signOut();throw new Error("Este usuário ainda não está vinculado à empresa Transportes Ivanilda.")}state.companyId=m.company_id;$("loginScreen").classList.add("hidden");$("app").classList.remove("hidden");$("userLabel").textContent=state.user.email||"Usuário";await loadCloudData();toast("Conectado à nuvem.")}
function navigate(page){state.page=page;document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));$(page+"Page").classList.remove("hidden");document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("pageTitle").textContent=({dashboard:"Visão geral",trips:"Viagens",pending:"Pendências",fleet:"Cadastros",reports:"Relatórios"})[page]}
document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>navigate(b.dataset.page));document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>navigate(b.dataset.goto));$("newTrip").onclick=$("newTripTop").onclick=newTrip;$("addTruck").onclick=()=>addCadastro("truck");$("addDriver").onclick=()=>addCadastro("driver");$("addClient").onclick=()=>addCadastro("client");$("tripSearch").oninput=renderTrips;$("tripFilter").onchange=renderTrips;
$("exportCsv").onclick=()=>{const rows=[["Viagem","Data","Origem","Destino","Contratante","Frete","Recebido","Pendente","Despesas"]];state.trips.forEach(t=>rows.push([t.number,t.date,t.origin,t.destination,t.clientName,t.freight,tripReceived(t),tripPending(t),tripExpenses(t)]));const csv=rows.map(r=>r.map(x=>`"${String(x??"").replace(/"/g,'""')}"`).join(";")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="transportes-ivanilda-viagens.csv";a.click();URL.revokeObjectURL(a.href)};
$("loginForm").onsubmit=async e=>{e.preventDefault();$("loginMessage").textContent="Conectando...";const {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error){$("loginMessage").textContent=error.message;return}state.user=data.user;try{await enterApp()}catch(err){$("loginMessage").textContent=err.message;console.error(err)}};
$("logoutBtn").onclick=async()=>{await db.auth.signOut();state.user=null;state.companyId=null;state.trips=[];state.trucks=[];state.drivers=[];state.clients=[];$("app").classList.add("hidden");$("loginScreen").classList.remove("hidden")};
db.auth.getSession().then(async({data})=>{if(data.session){state.user=data.session.user;try{await enterApp()}catch(e){$("loginMessage").textContent=e.message}}});
db.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"&&!session){$("app").classList.add("hidden");$("loginScreen").classList.remove("hidden")}});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
