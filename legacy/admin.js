let passcode = '';
let overviewData = null;

function showToast(msg) {
  const t = document.getElementById('adminToast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-passcode': passcode,
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

document.getElementById('adminLoginForm').addEventListener('submit', async e => {
  e.preventDefault();
  passcode = document.getElementById('adminPasscode').value.trim();
  const errEl = document.getElementById('loginError');
  errEl.style.display = 'none';

  try {
    await apiFetch('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode })
    });
    document.getElementById('loginCard').style.display = 'none';
    document.getElementById('adminWorkspace').style.display = 'block';
    await loadOverview();
  } catch (err) {
    errEl.textContent = err.message + ' (Start server via `node server.js` to use live CMS API).';
    errEl.style.display = 'block';
  }
});

async function loadOverview() {
  overviewData = await apiFetch('/api/admin/overview');
  populateForms();
}

function populateForms() {
  const { trust, bank, activities, gallery, enquiries, donations, autoReplyTemplates } = overviewData;

  document.getElementById('setTrustName').value = trust.name || '';
  document.getElementById('setPhone').value = trust.contactPhone || '';
  document.getElementById('setWhatsapp').value = trust.whatsappNumber || '';
  document.getElementById('setEmail').value = trust.email || '';
  document.getElementById('setTagline').value = trust.tagline || '';

  document.getElementById('setBankAccName').value = bank.accountName || '';
  document.getElementById('setBankName').value = bank.bankName || '';
  document.getElementById('setBankBranch').value = bank.branch || '';
  document.getElementById('setBankAccNo').value = bank.accountNumber || '';
  document.getElementById('setIfsc').value = bank.ifscCode || '';
  document.getElementById('setUpi').value = bank.upiId || '';

  document.getElementById('tplKovil').value = autoReplyTemplates['Temple Restoration Support (Kovil Meetpu)'] || '';
  document.getElementById('tplAnnadhanam').value = autoReplyTemplates['Daily Annadhanam Sponsorship (100 People)'] || '';
  document.getElementById('tplDonation').value = autoReplyTemplates['Donation & 80G Receipt'] || '';
  document.getElementById('tplGeneral').value = autoReplyTemplates['Volunteer Seva (Uzhavara Pani) / General'] || '';

  // Activities list
  document.getElementById('adminActivitiesList').innerHTML = activities.map(a => `
    <div class="admin-item-row">
      <div>
        <strong>${escapeHtml(a.title)}</strong>
        <div style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(a.category)} &bull; ${escapeHtml(a.beneficiaries)}</div>
      </div>
      <button class="btn btn-outline btn-sm" onclick="deleteActivity('${escapeHtml(a.id)}')">Delete</button>
    </div>
  `).join('');

  // Gallery list
  document.getElementById('adminGalleryList').innerHTML = gallery.map(g => `
    <div class="admin-item-row">
      <div>
        <strong>${escapeHtml(g.title)}</strong>
        <div style="font-size:0.84rem; color:var(--text-muted);">${escapeHtml(g.type.toUpperCase())} &bull; ${escapeHtml(g.category)} &bull; ${escapeHtml(g.src)}</div>
      </div>
      <button class="btn btn-outline btn-sm" onclick="deleteGallery('${escapeHtml(g.id)}')">Delete</button>
    </div>
  `).join('');

  // Enquiries list
  document.getElementById('adminEnquiriesList').innerHTML = enquiries.map(enq => `
    <div class="admin-item-row" style="align-items:flex-start;">
      <div>
        <span class="badge ${enq.status === 'Resolved' ? 'badge-green' : 'badge-amber'}">${escapeHtml(enq.id)} &bull; ${escapeHtml(enq.status)}</span>
        <strong style="display:block; margin-top:0.35rem;">${escapeHtml(enq.name)} (${escapeHtml(enq.phone)}) &mdash; ${escapeHtml(enq.topic)}</strong>
        <p style="margin:0.3rem 0; font-size:0.88rem;">${escapeHtml(enq.message)}</p>
        <small style="color:var(--teal-500);">Auto-Reply Sent: ${escapeHtml(enq.autoReplySent)}</small>
      </div>
      ${enq.status !== 'Resolved' ? `<button class="btn btn-green btn-sm" onclick="resolveEnquiry('${escapeHtml(enq.id)}')">Mark Resolved</button>` : ''}
    </div>
  `).join('');

  // Donations table
  document.getElementById('adminDonationsBody').innerHTML = donations.map(d => `
    <tr>
      <td><strong>${escapeHtml(d.id)}</strong></td>
      <td>${escapeHtml(d.donorName)}<br/><small>${escapeHtml(d.email)}</small></td>
      <td><strong>&#8377;${Number(d.amount).toLocaleString('en-IN')}</strong><br/><small>${escapeHtml(d.frequency)}</small></td>
      <td>${escapeHtml(d.cause)}</td>
      <td>${escapeHtml(d.method)}</td>
      <td><span class="badge badge-green">${escapeHtml(d.status)}</span></td>
    </tr>
  `).join('');
}

// Tabs
document.querySelectorAll('.admin-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.admin-pane').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.pane).classList.add('active');
  });
});

document.getElementById('refreshAdminBtn').addEventListener('click', async () => {
  await loadOverview();
  showToast('Dashboard refreshed');
});

document.getElementById('settingsForm').addEventListener('submit', async e => {
  e.preventDefault();
  await apiFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify({
      trust: {
        name: document.getElementById('setTrustName').value.trim(),
        contactPhone: document.getElementById('setPhone').value.trim(),
        whatsappNumber: document.getElementById('setWhatsapp').value.trim(),
        email: document.getElementById('setEmail').value.trim(),
        tagline: document.getElementById('setTagline').value.trim()
      },
      bank: {
        accountName: document.getElementById('setBankAccName').value.trim(),
        bankName: document.getElementById('setBankName').value.trim(),
        branch: document.getElementById('setBankBranch').value.trim(),
        accountNumber: document.getElementById('setBankAccNo').value.trim(),
        ifscCode: document.getElementById('setIfsc').value.trim(),
        upiId: document.getElementById('setUpi').value.trim()
      }
    })
  });
  await loadOverview();
  showToast('Trust contact & bank settings saved');
});

document.getElementById('addActivityForm').addEventListener('submit', async e => {
  e.preventDefault();
  await apiFetch('/api/activities', {
    method: 'POST',
    body: JSON.stringify({
      title: document.getElementById('actTitle').value.trim(),
      category: document.getElementById('actCategory').value.trim(),
      colorTheme: document.getElementById('actTheme').value,
      beneficiaries: document.getElementById('actBeneficiaries').value.trim(),
      summary: document.getElementById('actSummary').value.trim()
    })
  });
  e.target.reset();
  await loadOverview();
  showToast('Activity added');
});

document.getElementById('addGalleryForm').addEventListener('submit', async e => {
  e.preventDefault();
  await apiFetch('/api/gallery', {
    method: 'POST',
    body: JSON.stringify({
      type: document.getElementById('galType').value,
      category: document.getElementById('galCategory').value,
      title: document.getElementById('galTitle').value.trim(),
      src: document.getElementById('galSrc').value.trim(),
      videoUrl: document.getElementById('galVideoUrl').value.trim(),
      caption: document.getElementById('galCaption').value.trim()
    })
  });
  e.target.reset();
  await loadOverview();
  showToast('Gallery item added');
});

document.getElementById('autoReplyForm').addEventListener('submit', async e => {
  e.preventDefault();
  await apiFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify({
      autoReplyTemplates: {
        'Temple Restoration Support (Kovil Meetpu)': document.getElementById('tplKovil').value.trim(),
        'Daily Annadhanam Sponsorship (100 People)': document.getElementById('tplAnnadhanam').value.trim(),
        'Donation & 80G Receipt': document.getElementById('tplDonation').value.trim(),
        'Volunteer Seva (Uzhavara Pani) / General': document.getElementById('tplGeneral').value.trim()
      }
    })
  });
  await loadOverview();
  showToast('Auto-reply templates saved');
});

window.deleteActivity = async id => {
  await apiFetch('/api/activities/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadOverview();
  showToast('Activity removed');
};

window.deleteGallery = async id => {
  await apiFetch('/api/gallery/' + encodeURIComponent(id), { method: 'DELETE' });
  await loadOverview();
  showToast('Gallery item removed');
};

window.resolveEnquiry = async id => {
  await apiFetch('/api/enquiries/' + encodeURIComponent(id), {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Resolved' })
  });
  await loadOverview();
  showToast('Enquiry marked resolved');
};
