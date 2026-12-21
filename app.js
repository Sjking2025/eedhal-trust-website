const FALLBACK_DATA = {
  trust: {
    name: 'Eedhal Trust',
    tagline: 'Restoring Ancient Dilapidated Temples (Sidhalamadaindha Kovilgal Meetka) & Serving Daily Annadhanam to 100+ People.',
    registrationNote: '80G & 12A Tax-Exempt Registration Ready (Official Reg. No. To Be Supplied)',
    contactPhone: '+91 98XXX XXXXX (Official Number To Be Supplied)',
    whatsappNumber: '+91 98XXX XXXXX (To Be Supplied)',
    email: 'contact@eedhaltrust-placeholder.org',
    officeHours: 'Mon – Sun, 7:00 AM – 8:00 PM IST (Daily Annadhanam & Kovil Seva)'
  },
  bank: {
    accountName: 'Eedhal Trust (Verify Official Title)',
    bankName: '[Bank Name To Be Supplied]',
    branch: '[Branch Name & City To Be Supplied]',
    accountNumber: 'XXXX XXXX XXXX 0000 (To Be Supplied)',
    ifscCode: 'XXXX0000000 (To Be Supplied)',
    upiId: 'eedhaltrust@upi (Official UPI ID To Be Supplied)',
    qrNote: 'Sample Placeholder QR — Replace with Official Trust UPI QR Code before go-live',
    gatewayProvider: 'Razorpay / Cashfree / Stripe Ready (Sandbox Demo)'
  },
  activities: [
    {
      id: 'act-kovil',
      category: 'Temple Restoration',
      colorTheme: 'coral',
      image: 'assets/images/temple-restoration.jpg',
      causeValue: 'Sidhalamadaindha Kovilgal Meetka (Temple Restoration)',
      title: 'Sidhalamadaindha Kovilgal Meetka (Ancient Temple Restoration)',
      summary: 'Identifying neglected, dilapidated village temples and restoring stone sanctums, gopurams, mandapams, perimeter walls, and sacred Kumbabhishekam readiness.',
      beneficiaries: 'Core Mission #1 • Heritage Preservation',
      status: 'Active'
    },
    {
      id: 'act-annadhanam',
      category: 'Daily Annadhanam',
      colorTheme: 'marigold',
      image: 'assets/images/daily-annadhanam.jpg',
      causeValue: 'Daily Annadhanam — Sponsor 100 People (1 Day)',
      title: 'Daily Annadhanam — 100+ Peoples Every Day',
      summary: 'Freshly cooked, nutritious, traditional midday meals served with dignity every single day to 100+ elders, devotees, daily-wage workers, and needy villagers.',
      beneficiaries: '100+ Meals Daily • 3,000+ Monthly',
      status: 'Active'
    },
    {
      id: 'act-deepam',
      category: 'Nithya Pooja',
      colorTheme: 'indigo',
      image: 'assets/images/nithya-deepam.jpg',
      causeValue: 'Nithya Deepam & Sanctum Pooja Care',
      title: 'Nithya Deepam & Sanctum Maintenance Seva',
      summary: 'Supplying gingelly oil, wicks, pooja essentials, and monthly support for temple caretakers so revived temples stay illuminated daily.',
      beneficiaries: 'Daily Lamp & Pooja Support',
      status: 'Active'
    },
    {
      id: 'act-uzhavara',
      category: 'Volunteer Seva',
      colorTheme: 'emerald',
      image: 'assets/images/hero-temple.jpg',
      causeValue: 'General Trust Seva Fund',
      title: 'Uzhavara Pani & Festival Special Annadhanam',
      summary: 'Weekend volunteer temple-cleaning drives, shrub clearance around ancient shrines, and expanded Amavasai/Pournami community feeding.',
      beneficiaries: 'Community Volunteer Network',
      status: 'Active'
    }
  ],
  gallery: [
    {
      id: 'gal-1',
      type: 'photo',
      category: 'Temple Restoration',
      title: 'Sidhalamadaindha Kovilgal — Heritage Restoration Concept',
      caption: 'Sample Placeholder Visual — Replace with actual Before & After photographs of dilapidated temples restored by the Trust.',
      src: 'assets/images/temple-restoration.jpg',
      date: 'Sample Concept'
    },
    {
      id: 'gal-2',
      type: 'photo',
      category: 'Annadhanam',
      title: 'Daily Annadhanam — Serving 100+ People Every Day',
      caption: 'Sample Placeholder Visual — Replace with actual photographs of daily 100-person Annadhanam preparation and serving.',
      src: 'assets/images/daily-annadhanam.jpg',
      date: 'Sample Concept'
    },
    {
      id: 'gal-3',
      type: 'photo',
      category: 'Temple Restoration',
      title: 'Village Temple Mandapam & Courtyard Revival',
      caption: 'Sample Placeholder Visual — Replace with actual stonework, kalasam, and Kumbabhishekam photographs.',
      src: 'assets/images/hero-temple.jpg',
      date: 'Sample Concept'
    },
    {
      id: 'gal-4',
      type: 'photo',
      category: 'Community',
      title: 'Uzhavara Pani & Green Temple Campus Drive',
      caption: 'Sample Placeholder Visual — Replace with actual volunteer seva and Nandavanam garden photographs.',
      src: 'assets/images/nithya-deepam.jpg',
      date: 'Sample Concept'
    },
    {
      id: 'gal-5',
      type: 'video',
      category: 'Videos',
      title: 'Temple Restoration Journey — Before & After Reel (Video Slot)',
      caption: 'Video Gallery Slot — Supply MP4 file or YouTube embed link showing dilapidated temple restoration progress.',
      src: 'assets/images/temple-restoration.jpg',
      videoUrl: '',
      duration: '02:45',
      date: 'Video Slot Ready'
    },
    {
      id: 'gal-6',
      type: 'video',
      category: 'Videos',
      title: 'Daily 100-Person Annadhanam Seva Video (Video Slot)',
      caption: 'Video Gallery Slot — Supports YouTube embeds or self-hosted MP4 reels of daily Annadhanam service.',
      src: 'assets/images/daily-annadhanam.jpg',
      videoUrl: '',
      duration: '01:50',
      date: 'Video Slot Ready'
    }
  ],
  autoReplyTemplates: {
    'Temple Restoration Support (Kovil Meetpu)': 'Vanakkam {name}, thank you for contacting us regarding Sidhalamadaindha Kovilgal Meetka (Temple Restoration). Your enquiry (Ref: {ticketId}) has been logged. Our Trust coordinator will call you on {phone} within 4 business hours.',
    'Daily Annadhanam Sponsorship (100 People)': 'Vanakkam {name}, thank you for coming forward to support Daily Annadhanam for 100+ people (Ref: {ticketId}). Our Annadhanam coordinator will reach out on {phone} shortly to confirm your preferred date and share receipts.',
    'Donation & 80G Receipt': 'Dear {name}, thank you for your generous enquiry (Ref: {ticketId}) regarding Donations & 80G Tax Receipts. Our donor care desk will contact you on {phone} within 4 business hours.',
    'Volunteer Seva (Uzhavara Pani) / General': 'Vanakkam {name}, thank you for reaching out to our Trust (Ref: {ticketId}). Our volunteer & Uzhavara Pani coordinator will contact you on {phone} within 1 working day.'
  }
};

let siteData = FALLBACK_DATA;
let activeFilter = 'All';
let selectedFrequency = 'One-Time';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadSiteData() {
  try {
    const res = await fetch('/api/site-data');
    if (res.ok) {
      siteData = await res.json();
    }
  } catch (_) {
    const localOverride = localStorage.getItem('eedhal_site_override');
    if (localOverride) {
      siteData = JSON.parse(localOverride);
    }
  }
  hydratePage();
}

function hydratePage() {
  const { trust, bank } = siteData;
  document.getElementById('navTrustName').textContent = trust.name;
  document.getElementById('heroTagline').textContent = trust.tagline;
  document.getElementById('footerRegNote').textContent = trust.registrationNote;

  document.getElementById('bankAccountName').textContent = bank.accountName;
  document.getElementById('bankNameBranch').textContent = `${bank.bankName} — ${bank.branch}`;
  document.getElementById('bankAccountNumber').textContent = bank.accountNumber;
  document.getElementById('bankIfsc').textContent = bank.ifscCode;
  document.getElementById('bankUpiId').textContent = bank.upiId;
  document.getElementById('qrPlaceholderNote').textContent = bank.qrNote;
  document.getElementById('gatewayBadge').textContent = bank.gatewayProvider;

  document.getElementById('contactPhoneText').textContent = trust.contactPhone;
  document.getElementById('contactWhatsappText').textContent = trust.whatsappNumber;
  document.getElementById('contactEmailText').textContent = trust.email;
  document.getElementById('contactHoursText').textContent = trust.officeHours;

  renderActivities();
  renderGallery();
}

function renderActivities() {
  const grid = document.getElementById('activitiesGrid');
  grid.innerHTML = siteData.activities.map(act => `
    <article class="activity-card theme-${escapeHtml(act.colorTheme)}">
      ${act.image ? `
        <div class="activity-media">
          <img src="${escapeHtml(act.image)}" alt="${escapeHtml(act.title)}" />
        </div>
      ` : ''}
      <div class="activity-body">
        <div class="activity-top">
          <span class="badge badge-green">${escapeHtml(act.category)}</span>
          <span class="badge badge-amber">${escapeHtml(act.status)}</span>
        </div>
        <h3>${escapeHtml(act.title)}</h3>
        <p>${escapeHtml(act.summary)}</p>
        <div class="activity-footer">
          <span>${escapeHtml(act.beneficiaries)}</span>
          <a href="#donate" class="select-cause-link" data-cause="${escapeHtml(act.causeValue || '')}" style="color:var(--coral-500);">Support Cause &rarr;</a>
        </div>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.select-cause-link').forEach(link => {
    link.addEventListener('click', () => {
      const cause = link.dataset.cause;
      const select = document.getElementById('donCause');
      if (cause && select) {
        const match = Array.from(select.options).find(opt => opt.value === cause);
        if (match) {
          select.value = cause;
          updateImpactPreview();
        }
      }
    });
  });
}

function updateImpactPreview() {
  const pill = document.getElementById('impactPreviewPill');
  const amt = Number(document.getElementById('donAmount').value) || 0;
  const cause = document.getElementById('donCause').value;
  if (!pill) return;

  if (cause.includes('Annadhanam')) {
    const meals = Math.max(1, Math.round(amt / 35));
    pill.innerHTML = `&#127858; Your <strong>&#8377;${amt.toLocaleString('en-IN')}</strong> contribution serves approximately <strong>${meals} nutritious Annadhanam meals</strong>!`;
  } else if (cause.includes('Kovilgal') || cause.includes('Temple')) {
    pill.innerHTML = `&#127963;&#65039; Your <strong>&#8377;${amt.toLocaleString('en-IN')}</strong> contribution directly supports <strong>stone &amp; lime-mortar temple restoration</strong>.`;
  } else if (cause.includes('Deepam')) {
    const days = Math.max(1, Math.round(amt / 250));
    pill.innerHTML = `&#129684; Your <strong>&#8377;${amt.toLocaleString('en-IN')}</strong> contribution illuminates <strong>Nithya Deepam &amp; daily pooja for ~${days} days</strong>.`;
  } else {
    pill.innerHTML = `&#10024; Your <strong>&#8377;${amt.toLocaleString('en-IN')}</strong> contribution supports both temple restoration &amp; daily 100-person Annadhanam.`;
  }
}

function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  const items = siteData.gallery.filter(item => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Videos') return item.type === 'video';
    return item.category === activeFilter;
  });

  grid.innerHTML = items.map(item => `
    <div class="gallery-card" data-gallery-id="${escapeHtml(item.id)}" tabindex="0" role="button">
      <div class="gallery-thumb">
        <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}" />
        ${item.type === 'video' ? `
          <div class="video-play-badge">
            <div class="video-play-circle">&#9658;</div>
          </div>
        ` : ''}
      </div>
      <div class="gallery-meta">
        <span class="badge ${item.type === 'video' ? 'badge-coral' : 'badge-indigo'}">
          ${item.type === 'video' ? `Video &bull; ${escapeHtml(item.duration || 'Reel')}` : escapeHtml(item.category)}
        </span>
        <h4>${escapeHtml(item.title)}</h4>
        <p>${escapeHtml(item.caption)}</p>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.gallery-card').forEach(card => {
    card.addEventListener('click', () => openMediaModal(card.dataset.galleryId));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMediaModal(card.dataset.galleryId);
      }
    });
  });
}

function openMediaModal(id) {
  const item = siteData.gallery.find(g => g.id === id);
  if (!item) return;
  const modal = document.getElementById('mediaModal');
  const body = document.getElementById('mediaModalBody');

  let mediaHtml = `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}" style="width:100%; border-radius:14px; margin-bottom:1rem;" />`;
  if (item.type === 'video') {
    if (item.videoUrl && item.videoUrl.includes('youtube.com/embed')) {
      mediaHtml = `<iframe src="${escapeHtml(item.videoUrl)}" style="width:100%; aspect-ratio:16/9; border:none; border-radius:14px; margin-bottom:1rem;" allowfullscreen></iframe>`;
    } else if (item.videoUrl && item.videoUrl.endsWith('.mp4')) {
      mediaHtml = `<video controls style="width:100%; border-radius:14px; margin-bottom:1rem;"><source src="${escapeHtml(item.videoUrl)}" type="video/mp4" /></video>`;
    } else {
      mediaHtml = `
        <div style="position:relative; border-radius:14px; overflow:hidden; margin-bottom:1rem;">
          <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}" style="width:100%; opacity:0.8;" />
          <div style="position:absolute; inset:0; display:grid; place-items:center; background:rgba(21,53,37,0.55); color:#fff; text-align:center; padding:1.5rem;">
            <div>
              <div style="font-size:2.4rem;">&#9658;</div>
              <strong>Video Player Ready</strong>
              <p style="margin:0.35rem 0 0; font-size:0.88rem;">Add an MP4 or YouTube embed URL in the Admin Portal once official Trust videos are ready.</p>
            </div>
          </div>
        </div>
      `;
    }
  }

  body.innerHTML = `
    <span class="badge badge-green">${escapeHtml(item.category)} &bull; ${escapeHtml(item.date)}</span>
    <h3 id="mediaModalTitle" style="margin:0.65rem 0 0.75rem;">${escapeHtml(item.title)}</h3>
    ${mediaHtml}
    <p style="margin:0; color:var(--text-muted);">${escapeHtml(item.caption)}</p>
  `;
  modal.classList.add('open');
}

// Navigation & Gallery Filter Events
document.getElementById('mobileMenuBtn').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('open');
});

document.getElementById('galleryFilters').addEventListener('click', e => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  activeFilter = btn.dataset.filter;
  renderGallery();
});

// Donation Form Controls
document.querySelectorAll('.freq-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.freq-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFrequency = btn.dataset.freq;
  });
});

document.querySelectorAll('.amt-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.amt-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('donAmount').value = btn.dataset.amt;
    updateImpactPreview();
  });
});

document.getElementById('donAmount').addEventListener('input', updateImpactPreview);
document.getElementById('donCause').addEventListener('change', updateImpactPreview);
updateImpactPreview();

// Copy Bank / UPI Details
document.querySelectorAll('.copy-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const targetEl = document.getElementById(btn.dataset.copyTarget);
    if (!targetEl) return;
    try {
      await navigator.clipboard.writeText(targetEl.textContent.trim());
      const orig = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = orig; }, 1500);
    } catch (_) {}
  });
});

// Payment Gateway Simulated Checkout
document.getElementById('donationForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    amount: Number(document.getElementById('donAmount').value),
    frequency: selectedFrequency,
    cause: document.getElementById('donCause').value,
    donorName: document.getElementById('donName').value.trim(),
    phone: document.getElementById('donPhone').value.trim(),
    email: document.getElementById('donEmail').value.trim(),
    pan: document.getElementById('donPan').value.trim(),
    receipt80G: document.getElementById('don80G').checked
  };

  let orderData = { orderId: 'order_eedhal_' + Math.random().toString(36).slice(2, 9), amountInPaise: payload.amount * 100 };
  try {
    const res = await fetch('/api/payment/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) orderData = await res.json();
  } catch (_) {}

  const modal = document.getElementById('gatewayModal');
  const body = document.getElementById('gatewayModalBody');
  body.innerHTML = `
    <span class="badge badge-green">&#128274; Secure Gateway Sandbox</span>
    <h3 id="gatewayModalTitle" style="margin:0.6rem 0;">Complete Your Contribution</h3>
    <p style="font-size:0.9rem; color:var(--text-muted); margin-top:0;">
      Simulates Razorpay / Cashfree / Stripe checkout popup. In production, real Trust merchant keys verify the HMAC signature server-side.
    </p>
    <div style="background:var(--french-green-50); border:1px solid var(--border-soft); border-radius:14px; padding:1rem; margin:1rem 0;">
      <div style="display:flex; justify-content:space-between;"><span>Order ID</span><strong>${escapeHtml(orderData.orderId)}</strong></div>
      <div style="display:flex; justify-content:space-between; margin-top:0.35rem;"><span>Cause</span><strong>${escapeHtml(payload.cause)}</strong></div>
      <div style="display:flex; justify-content:space-between; margin-top:0.35rem;"><span>Amount (${escapeHtml(payload.frequency)})</span><strong style="font-size:1.15rem; color:var(--coral-500);">&#8377;${payload.amount.toLocaleString('en-IN')}</strong></div>
    </div>
    <div class="field">
      <label for="sandboxMethod">Select Payment Instrument</label>
      <select id="sandboxMethod">
        <option value="UPI Intent / QR">UPI (GPay / PhonePe / BHIM)</option>
        <option value="Credit / Debit Card">Visa / Mastercard / RuPay Card</option>
        <option value="Netbanking">Netbanking (All Major Indian Banks)</option>
      </select>
    </div>
    <button type="button" id="confirmSandboxPay" class="btn btn-primary" style="width:100%;">
      Authorize Demo Payment &amp; Generate 80G Receipt
    </button>
  `;
  modal.classList.add('open');

  document.getElementById('confirmSandboxPay').addEventListener('click', async () => {
    const method = document.getElementById('sandboxMethod').value;
    let donation = {
      id: '80G-2026-' + Math.floor(1000 + Math.random() * 9000),
      paymentId: 'pay_demo_' + Math.random().toString(36).slice(2, 8),
      ...payload,
      method
    };
    try {
      const res = await fetch('/api/payment/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, orderId: orderData.orderId, method })
      });
      if (res.ok) {
        const json = await res.json();
        donation = json.donation;
      }
    } catch (_) {}

    body.innerHTML = `
      <span class="badge badge-green">&#9989; Payment Verified (Sandbox Demo)</span>
      <h3 style="margin:0.7rem 0;">Thank You, ${escapeHtml(donation.donorName)}!</h3>
      <p style="font-size:0.9rem; color:var(--text-muted);">
        Your provisional 80G receipt has been logged and queued for automated email delivery to <strong>${escapeHtml(donation.email)}</strong>.
      </p>
      <div style="background:#FAFDFB; border:1.5px dashed var(--french-green-500); border-radius:14px; padding:1rem; font-size:0.9rem;">
        <div><strong>Receipt No:</strong> ${escapeHtml(donation.id)}</div>
        <div><strong>Payment Ref:</strong> ${escapeHtml(donation.paymentId)}</div>
        <div><strong>Amount:</strong> &#8377;${Number(donation.amount).toLocaleString('en-IN')} (${escapeHtml(donation.method)})</div>
        <div><strong>80G Status:</strong> ${donation.receipt80G ? 'Eligible (Subject to Live Trust PAN/80G Reg.)' : 'Standard Receipt'}</div>
      </div>
    `;
  });
});

// Enquiry Form + Automated Reply
document.getElementById('enquiryForm').addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    name: document.getElementById('enqName').value.trim(),
    phone: document.getElementById('enqPhone').value.trim(),
    email: document.getElementById('enqEmail').value.trim(),
    topic: document.getElementById('enqTopic').value,
    message: document.getElementById('enqMessage').value.trim()
  };

  let ticketId = 'ENQ-2026-' + Math.floor(100 + Math.random() * 900);
  const template =
    (siteData.autoReplyTemplates && siteData.autoReplyTemplates[payload.topic]) ||
    'Thank you {name}, we logged your enquiry ({ticketId}) and will contact {phone}.';
  let replyText = template
    .replace(/\{name\}/g, payload.name)
    .replace(/\{ticketId\}/g, ticketId)
    .replace(/\{phone\}/g, payload.phone);

  try {
    const res = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const json = await res.json();
      ticketId = json.enquiry.id;
      replyText = json.autoReply.message;
    }
  } catch (_) {}

  document.getElementById('autoReplyTicket').textContent = ticketId;
  document.getElementById('autoReplyMessage').textContent = replyText;
  document.getElementById('autoReplyBox').classList.add('visible');
  e.target.reset();
});

// Modal Close Handlers
['mediaModal', 'gatewayModal'].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('click', e => {
    if (e.target === el) el.classList.remove('open');
  });
});
document.getElementById('closeMediaModal').addEventListener('click', () => {
  document.getElementById('mediaModal').classList.remove('open');
});
document.getElementById('closeGatewayModal').addEventListener('click', () => {
  document.getElementById('gatewayModal').classList.remove('open');
});

loadSiteData();
