const API_URL = "https://fakestoreapi.com/products";
// Precio de referencia: USD 1 = ARS 1.695,10 (MEP consultado el 24/11/2026).
// Se suma un 65% estimado por importación, logística y margen comercial.
const TIPO_CAMBIO_REFERENCIA = 1695.10;
const FACTOR_IMPORTACION_Y_MARGEN = 1.65;
function precioImportadoARS(precioUSD){
  const estimado=Number(precioUSD)*TIPO_CAMBIO_REFERENCIA*FACTOR_IMPORTACION_Y_MARGEN;
  return Math.ceil(estimado/1000)*1000;
}
const STORAGE_KEY = "importadora-global-carrito-v1";
const apiGrid = document.querySelector("#productos-api");
const apiStatus = document.querySelector("#estado-productos");
let apiProducts = [];
let cart = readCart();

function readCart(){
  try { const value=JSON.parse(localStorage.getItem(STORAGE_KEY)); return Array.isArray(value)?value:[]; }
  catch { return []; }
}
function saveCart(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(cart)); }
function escapeHTML(value){
  return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function money(value){
  return new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:2}).format(value);
}
function updateCart(){
  const count=cart.reduce((sum,p)=>sum+p.quantity,0);
  const total=cart.reduce((sum,p)=>sum+p.price*p.quantity,0);
  document.querySelector("#contador-carrito").textContent=count;
  document.querySelector("#total-carrito").textContent=money(total);
  const list=document.querySelector("#items-carrito");
  if(!cart.length){list.innerHTML='<p class="carrito-vacio">Todavía no agregaste productos.</p>';return;}
  list.innerHTML=cart.map(p=>`<article class="item-carrito">
    <img src="${escapeHTML(p.image)}" alt="">
    <div><h3>${escapeHTML(p.name)}</h3><small>${money(p.price)} por unidad</small>
      <div class="controles-cantidad">
        <button type="button" data-minus="${escapeHTML(p.id)}" aria-label="Restar una unidad">−</button>
        <span>${p.quantity}</span>
        <button type="button" data-plus="${escapeHTML(p.id)}" aria-label="Sumar una unidad">+</button>
      </div>
    </div>
    <button class="eliminar-item" type="button" data-remove="${escapeHTML(p.id)}" aria-label="Eliminar ${escapeHTML(p.name)}">✕</button>
  </article>`).join("");
}
function addProduct(product){
  const existing=cart.find(p=>String(p.id)===String(product.id));
  if(existing)existing.quantity++;
  else cart.push({...product,quantity:1});
  saveCart();updateCart();openCart();
}
function quantityChange(id,delta){
  const item=cart.find(p=>String(p.id)===String(id));if(!item)return;
  item.quantity+=delta;
  if(item.quantity<1)cart=cart.filter(p=>String(p.id)!==String(id));
  saveCart();updateCart();
}
function removeProduct(id){cart=cart.filter(p=>String(p.id)!==String(id));saveCart();updateCart();}

async function loadProducts(){
  apiStatus.textContent="Cargando productos desde la API…";
  try{
    const response=await fetch(API_URL);
    if(!response.ok)throw new Error(`Error HTTP ${response.status}`);
    apiProducts=await response.json();
    renderApiProducts(apiProducts);
    apiStatus.textContent=`Se cargaron ${apiProducts.length} productos del catálogo. Los precios en pesos son estimaciones de importación.`;
  }catch(error){
    apiStatus.textContent="No se pudo cargar el catálogo externo. Revisá tu conexión e intentá nuevamente.";
    apiGrid.innerHTML='<p class="alert alert-warning w-100">El catálogo de demostración no está disponible por el momento.</p>';
    console.error("Error al consultar la API:",error);
  }
}
function renderApiProducts(items){
  if(!items.length){apiGrid.innerHTML='<p>No encontramos productos para esa búsqueda.</p>';return;}
  apiGrid.innerHTML=items.map(p=>`<article class="card">
    <img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.title)}" loading="lazy">
    <div class="card-contenido">
      <span class="categoria">${escapeHTML(p.category)}</span>
      <h3>${escapeHTML(p.title)}</h3>
      <p>${escapeHTML((p.description||"Producto seleccionado.").slice(0,115))}${p.description?.length>115?"…":""}</p>
      <strong>${money(precioImportadoARS(p.price))}</strong>
      <button class="agregar-carrito" type="button" data-api-add="${Number(p.id)}">Agregar al carrito</button>
    </div>
  </article>`).join("");
}
function filterAndSort(){
  const term=document.querySelector("#buscar-productos").value.trim().toLowerCase();
  const order=document.querySelector("#orden-productos").value;
  let filtered=apiProducts.filter(p=>`${p.title} ${p.category}`.toLowerCase().includes(term));
  if(order==="asc")filtered.sort((a,b)=>a.price-b.price);
  if(order==="desc")filtered.sort((a,b)=>b.price-a.price);
  renderApiProducts(filtered);
}
document.querySelector("#buscar-productos").addEventListener("input",filterAndSort);
document.querySelector("#orden-productos").addEventListener("change",filterAndSort);

const panel=document.querySelector("#panel-carrito");
const backdrop=document.querySelector("#fondo-carrito");
function openCart(){panel.classList.add("abierto");panel.setAttribute("aria-hidden","false");backdrop.hidden=false;document.querySelector("#cerrar-carrito").focus();}
function closeCart(){panel.classList.remove("abierto");panel.setAttribute("aria-hidden","true");backdrop.hidden=true;document.querySelector("#abrir-carrito").focus();}
document.querySelector("#abrir-carrito").addEventListener("click",openCart);
document.querySelector("#cerrar-carrito").addEventListener("click",closeCart);
backdrop.addEventListener("click",closeCart);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&panel.classList.contains("abierto"))closeCart();});

document.addEventListener("click",e=>{
  const local=e.target.closest("[data-id].agregar-carrito");
  const api=e.target.closest("[data-api-add]");
  const plus=e.target.closest("[data-plus]");
  const minus=e.target.closest("[data-minus]");
  const remove=e.target.closest("[data-remove]");
  if(local)addProduct({id:local.dataset.id,name:local.dataset.name,price:Number(local.dataset.price),image:local.dataset.image});
  if(api){const p=apiProducts.find(item=>item.id===Number(api.dataset.apiAdd));if(p)addProduct({id:`api-${p.id}`,name:p.title,price:precioImportadoARS(p.price),image:p.image});}
  if(plus)quantityChange(plus.dataset.plus,1);
  if(minus)quantityChange(minus.dataset.minus,-1);
  if(remove)removeProduct(remove.dataset.remove);
});
document.querySelector("#finalizar-compra").addEventListener("click",()=>{
  if(!cart.length){alert("Tu carrito está vacío.");return;}
  const total=cart.reduce((sum,p)=>sum+p.price*p.quantity,0);
  alert(`¡Gracias por su compra. Total del pedido: ${money(total)}. Pago Exitoso.`);
});
document.querySelector("#anio").textContent=new Date().getFullYear();

const contactForm=document.querySelector("#form-contacto");
contactForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=document.querySelector("#estado-formulario");
  if(!contactForm.reportValidity())return;
  const button=document.querySelector("#enviar-formulario");
  button.disabled=true;status.textContent="Enviando mensaje…";
  try{
    const response=await fetch(contactForm.action,{method:"POST",body:new FormData(contactForm),headers:{Accept:"application/json"}});
    if(response.ok){status.textContent="¡Mensaje enviado correctamente! Gracias por contactarnos.";contactForm.reset();}
    else{
      const result=await response.json().catch(()=>({}));
      status.textContent=result.errors?.map(e=>e.message).join(" ")||"No se pudo enviar el mensaje. Verificá el formulario de Formspree e intentá nuevamente.";
    }
  }catch(error){
    status.textContent="No se pudo conectar con el servicio de envío. Intentá nuevamente.";
    console.error(error);
  }finally{button.disabled=false;}
});

updateCart();
loadProducts();


// Carrusel de reseñas: avance automático, controles manuales y pausa accesible.
(()=>{
  const track=document.querySelector("#resenas-pista");
  if(!track)return;
  const slides=[...track.querySelectorAll(".resena")];
  const dots=document.querySelector("#resenas-puntos");
  const previous=document.querySelector("#resena-anterior");
  const next=document.querySelector("#resena-siguiente");
  const pauseButton=document.querySelector("#resena-pausa");
  const root=document.querySelector(".resenas-carrusel");
  let current=0, timer=null, paused=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hovering=false, focused=false;
  slides.forEach((slide,index)=>{
    const dot=document.createElement("button");
    dot.type="button";
    dot.setAttribute("aria-label",`Mostrar reseña ${index+1}`);
    dot.addEventListener("click",()=>{show(index);restart()});
    dots.append(dot);
  });
  const indicators=[...dots.children];
  function show(index){
    current=(index+slides.length)%slides.length;
    track.style.transform=`translateX(-${current*100}%)`;
    indicators.forEach((dot,i)=>dot.setAttribute("aria-current",String(i===current)));
  }
  function schedule(){
    clearInterval(timer);
    if(!paused&&!hovering&&!focused&&!document.hidden)
      timer=setInterval(()=>show(current+1),4800);
  }
  function restart(){schedule()}
  function updatePause(){
    pauseButton.textContent=paused?"▶":"Ⅱ";
    pauseButton.setAttribute("aria-label",paused?"Reanudar reproducción automática":"Pausar reproducción automática");
    schedule();
  }
  previous.addEventListener("click",()=>{show(current-1);restart()});
  next.addEventListener("click",()=>{show(current+1);restart()});
  pauseButton.addEventListener("click",()=>{paused=!paused;updatePause()});
  root.addEventListener("mouseenter",()=>{hovering=true;schedule()});
  root.addEventListener("mouseleave",()=>{hovering=false;schedule()});
  root.addEventListener("focusin",()=>{focused=true;schedule()});
  root.addEventListener("focusout",event=>{if(!root.contains(event.relatedTarget)){focused=false;schedule()}});
  document.addEventListener("visibilitychange",schedule);
  show(0);updatePause();
})();
