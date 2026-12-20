(() => {
  const $ = (s) => document.querySelector(s);
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const money = (kobo) => new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(Number(kobo||0)/100);
  const date = (value) => value ? new Date(value).toLocaleDateString('en-NG',{year:'numeric',month:'short',day:'numeric'}) : '—';
  let token = '';
  try { token = JSON.parse(localStorage.getItem('rel-render-session') || '{}').access_token || ''; } catch (_) {}
  const status = (message, error=false) => { const el=$('#ex-status'); if(el){el.textContent=message;el.style.color=error?'#b42318':'';} };
  async function api(path, options={}) {
    if (!token) throw new Error('Admin session not found. Sign in through the main admin page first.');
    const headers = {...(options.headers||{}),Authorization:`Bearer ${token}`};
    if(options.body) headers['Content-Type']='application/json';
    const response=await fetch('/api'+path,{...options,headers});
    const raw=await response.text(); let data={}; try{data=raw?JSON.parse(raw):{};}catch(_){}
    if(!response.ok) throw new Error(data.error||`Request failed (${response.status}).`);
    return data;
  }
  function showTab(name) {
    document.querySelectorAll('.ex-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
    document.querySelectorAll('.ex-panel').forEach(p=>p.classList.toggle('active',p.id===`panel-${name}`));
  }
  document.querySelectorAll('.ex-tab').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
  async function loadCustomers(){
    const rows=await api('/admin/customers');
    $('#customers-body').innerHTML=rows.length?rows.map(r=>`<tr><td><strong>${escapeHtml(r.full_name||'Customer')}</strong><br><span class="ex-muted">${escapeHtml(r.id)}</span></td><td>${escapeHtml(r.email)}<br>${escapeHtml(r.phone||'')}</td><td>${date(r.created_at)}</td><td>${r.order_count}</td><td>${money(r.lifetime_value_kobo)}</td></tr>`).join(''):'<tr><td colspan="5">No registered customers yet.</td></tr>';
  }
  async function loadReviews(){
    const rows=await api('/admin/reviews');
    $('#reviews-body').innerHTML=rows.length?rows.map(r=>`<tr><td><strong>${escapeHtml(r.product_name)}</strong><br>${escapeHtml(r.customer_name)}<br><span class="ex-muted">${escapeHtml(r.customer_email)}</span></td><td>${'★'.repeat(Number(r.rating))}</td><td><strong>${escapeHtml(r.title)}</strong><br>${escapeHtml(r.body)}</td><td><span class="ex-chip">${r.verified_purchase?'Verified':'Unverified'}</span></td><td><span class="ex-chip">${escapeHtml(r.status)}</span><div class="ex-actions" style="margin-top:7px"><button class="ex-btn small" data-review-status="approved" data-id="${r.id}">Approve</button><button class="ex-btn small" data-review-status="rejected" data-id="${r.id}">Reject</button></div></td></tr>`).join(''):'<tr><td colspan="5">No reviews submitted.</td></tr>';
  }
  async function loadSubscribers(){
    const rows=await api('/admin/subscribers');
    $('#subscribers-body').innerHTML=rows.length?rows.map(r=>`<tr><td>${escapeHtml(r.email)}</td><td>${escapeHtml(r.status)}</td><td>${escapeHtml(r.source)}</td><td>${date(r.created_at)}</td></tr>`).join(''):'<tr><td colspan="4">No subscribers yet.</td></tr>';
  }
  async function loadInquiries(){
    const rows=await api('/admin/wholesale-inquiries');
    $('#inquiries-body').innerHTML=rows.length?rows.map(r=>`<tr><td><strong>${escapeHtml(r.customer_name)}</strong><br>${escapeHtml(r.customer_email)}</td><td>${escapeHtml(r.message)}</td><td>${r.estimated_units||'—'}</td><td>${escapeHtml(r.status)}</td><td><select data-inquiry-status data-id="${r.id}"><option value="new" ${r.status==='new'?'selected':''}>New</option><option value="contacted" ${r.status==='contacted'?'selected':''}>Contacted</option><option value="closed" ${r.status==='closed'?'selected':''}>Closed</option></select></td></tr>`).join(''):'<tr><td colspan="5">No wholesale enquiries yet.</td></tr>';
  }
  async function loadInvoices(){
    const [invoices,orders]=await Promise.all([api('/admin/invoices'),api('/admin/orders')]);
    const existing=new Map(invoices.map(i=>[i.snapshot?.orderNumber,i]));
    $('#invoices-body').innerHTML=orders.length?orders.map(o=>{
      const inv=existing.get(o.order_number);
      return `<tr><td>${escapeHtml(o.order_number)}</td><td>${escapeHtml(o.customer_name)}<br><span class="ex-muted">${escapeHtml(o.customer_email)}</span></td><td>${money(o.total_kobo)}</td><td>${escapeHtml(o.payment_status)}</td><td>${inv?escapeHtml(inv.invoice_number):'Not issued'}</td><td><button class="ex-btn small" data-invoice-order="${o.id}">${inv?'Print invoice':'Create invoice'}</button></td></tr>`;
    }).join(''):'<tr><td colspan="6">No orders yet.</td></tr>';
  }
  async function loadEmailLogs(){
    const rows=await api('/admin/email/logs');
    $('#email-logs-body').innerHTML=rows.length?rows.map(r=>`<tr><td>${escapeHtml(r.recipient)}</td><td>${escapeHtml(r.subject)}</td><td>${escapeHtml(r.status)}</td><td>${date(r.created_at)}</td></tr>`).join(''):'<tr><td colspan="4">No email activity yet.</td></tr>';
  }
  function printInvoice(inv){
    const s=inv.snapshot||{};
    const lines=(s.items||[]).map(i=>`<tr><td>${escapeHtml(i.product_name)}</td><td>${i.quantity}</td><td>${money(i.unit_price_kobo)}</td><td>${money(i.line_total_kobo)}</td></tr>`).join('');
    const w=window.open('','_blank','noopener,noreferrer');
    if(!w){status('Allow pop-ups to print the invoice.',true);return;}
    w.document.write(`<!doctype html><html><head><title>${escapeHtml(inv.invoice_number)}</title><style>body{font:14px Arial,sans-serif;color:#211b14;margin:40px}h1{font-family:Georgia;font-weight:400}small{color:#766b5e}table{width:100%;border-collapse:collapse;margin:28px 0}td,th{padding:12px;border-bottom:1px solid #ddd;text-align:left}th{font-size:11px;text-transform:uppercase}.total{text-align:right;font-size:18px;font-weight:bold}.brand{letter-spacing:.18em;font-size:11px}</style></head><body><p class="brand">RAMAT ESSENCE LUXE</p><h1>Invoice</h1><p><strong>${escapeHtml(inv.invoice_number)}</strong><br><small>Issued ${date(inv.created_at||s.issuedAt)}</small></p><h3>Bill to</h3><p>${escapeHtml(s.customerName)}<br>${escapeHtml(s.customerEmail)}<br>${escapeHtml(s.customerPhone)}<br>${escapeHtml(s.address)}</p><p>Order reference: ${escapeHtml(s.orderNumber)}</p><table><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead><tbody>${lines}</tbody></table><p>Subtotal: ${money(s.subtotalKobo)}</p><p>Delivery: ${money(s.deliveryFeeKobo)}</p><p class="total">Total: ${money(s.totalKobo)}</p><p>Payment status: ${escapeHtml(s.paymentStatus)}</p><small>Thank you for shopping with Ramat Essence Luxe.</small><script>window.onload=()=>window.print()<\/script></body></html>`);
    w.document.close();\n    w.focus();\n    w.print();
  }
  document.addEventListener('click',async e=>{
    const review=e.target.closest('[data-review-status]');
    const invoice=e.target.closest('[data-invoice-order]');
    try{
      if(review){await api(`/admin/reviews/${review.dataset.id}`,{method:'PATCH',body:JSON.stringify({status:review.dataset.reviewStatus})});await loadReviews();status('Review moderation saved.');}
      if(invoice){const inv=await api(`/admin/invoices/${invoice.dataset.invoiceOrder}`,{method:'POST',body:'{}'});printInvoice(inv);await loadInvoices();status('Invoice ready.');}
    }catch(err){status(err.message,true);}
  });
  document.addEventListener('change',async e=>{
    const select=e.target.closest('[data-inquiry-status]');if(!select)return;
    try{await api(`/admin/wholesale-inquiries/${select.dataset.id}`,{method:'PATCH',body:JSON.stringify({status:select.value})});status('Enquiry status updated.');}
    catch(err){status(err.message,true);}
  });
  $('#email-form').addEventListener('submit',async e=>{
    e.preventDefault();$('#email-status').textContent='Sending…';
    try{
      await api('/admin/email/send',{method:'POST',body:JSON.stringify({to:$('#email-to').value,subject:$('#email-subject').value,body:$('#email-body').value})});
      e.target.reset();$('#email-status').textContent='Email sent and logged.';await loadEmailLogs();
    }catch(err){$('#email-status').textContent=err.message;}
  });
  (async()=>{
    if(!token){status('No admin session. Sign in on the main admin page, then open this workspace.',true);return;}
    try{
      await loadCustomers();await loadReviews();await loadSubscribers();await loadInquiries();await loadInvoices();await loadEmailLogs();
      status('Connected. Customer experience records are loading from PostgreSQL.');
    }catch(err){status(err.message,true);}
  })();
})();