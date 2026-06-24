const form = document.querySelector("#verification-form");
const result = document.querySelector("#result");
const button = document.querySelector("#submit-button");
const capOrderForm = document.querySelector("#cap-order-form");
const capOrderResult = document.querySelector("#cap-order-result");
const historyElement = document.querySelector("#order-history");
const feedbackForm = document.querySelector("#feedback-form");
const exportHistoryButton = document.querySelector("#export-history");
const networkStatus = document.querySelector("#network-status");
const modeBanner = document.querySelector("#mode-banner");
const HISTORY_KEY = "proofmesh-pilot-history-v1";

// Firefox can restore form values after a page refresh from its session cache.
// The Local Sandbox is intentionally stateless, so every fresh view begins empty.
window.addEventListener("pageshow", () => {
  requestAnimationFrame(() => form.reset());
});

const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
}[character]));

async function renderRuntimeMode() {
  try {
    const response = await fetch("/health");
    const health = await response.json();
    const isUpstream = health.mode === "cap-upstream";
    networkStatus.innerHTML = `<span class="status-dot ${isUpstream ? "attention" : ""}"></span>${isUpstream ? "Full Upstream Mode configured" : "Safe Pilot Mode configured"}`;
    modeBanner.innerHTML = isUpstream
      ? `<strong>Full Upstream Mode</strong><span>Real external Provider payments are enabled. Do not begin a test until the Provider AA Wallet has at least ${escapeHtml(health.upstreamMinimumUsdc)} USDC and CROO upstream creation is healthy.</span>`
      : `<strong>Safe Pilot Mode</strong><span>Buyer → ProofMesh payment is real; the three evidence roles run internally without upstream CAP payments.</span>`;
    modeBanner.className = `mode-banner ${isUpstream ? "upstream" : "pilot"}`;
  } catch {
    networkStatus.innerHTML = `<span class="status-dot attention"></span> Runtime mode unavailable`;
    modeBanner.textContent = "Could not read the local runtime configuration.";
  }
}

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
}

function saveHistory(history) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

async function saveRecordToServer(record) {
  const response = await fetch("/v1/pilot-records", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record),
  });
  if (!response.ok) throw new Error("Could not save this pilot record to the local server.");
}

async function hydrateHistory() {
  try {
    const response = await fetch("/v1/pilot-records");
    if (!response.ok) throw new Error("Pilot record store unavailable.");
    const remote = await response.json();
    const local = loadHistory();
    const merged = [...remote, ...local.filter((entry) => !remote.some((record) => record.orderId === entry.orderId))];
    saveHistory(merged);
  } catch {
    // The browser copy remains usable when the local server is offline.
  }
  renderHistory();
}

function renderHistory() {
  const history = loadHistory();
  if (!history.length) {
    historyElement.innerHTML = `<p class="history-empty">No imported orders yet. Import a real CAP order above, then save a tester's voluntary note.</p>`;
    return;
  }
  historyElement.innerHTML = history.map((entry) => `<article class="history-entry">
    <div><strong>${escapeHtml(entry.orderId)}</strong><span>${escapeHtml(entry.status)} · ${escapeHtml(entry.priceUsdc)} USDC</span></div>
    <div class="history-feedback">${entry.rating ? `<b>${escapeHtml(entry.rating)}/5</b><p>${escapeHtml(entry.note || "No written feedback.")}</p>` : `<p>Awaiting voluntary tester feedback.</p>`}</div>
  </article>`).join("");
}

function recordOrder(order) {
  const history = loadHistory();
  const existing = history.find((entry) => entry.orderId === order.orderId);
  const next = { ...(existing || {}), orderId: order.orderId, status: order.status, priceUsdc: order.priceUsdc, importedAt: new Date().toISOString() };
  saveHistory([next, ...history.filter((entry) => entry.orderId !== order.orderId)].slice(0, 25));
  void saveRecordToServer(next).catch(() => renderHistory());
  document.querySelector("#feedback-order-id").value = order.orderId;
  renderHistory();
}

function verificationPackMarkup(pack) {
  const evidence = pack.evidence.map((item) => `
    <section class="evidence">
      <div class="evidence-top"><span class="provider">${escapeHtml(item.provider)}</span><span class="tag ${item.verdict === "inconclusive" ? "inconclusive" : ""}">${escapeHtml(item.verdict)} · ${Math.round(item.confidence * 100)}%</span></div>
      <p>${escapeHtml(item.summary)}</p>
      ${item.citations.map((citation) => `<a class="citation" href="${escapeHtml(citation.url)}" target="_blank" rel="noreferrer">↗ ${escapeHtml(citation.title)}</a>`).join("")}
    </section>`).join("");
  const receiptLines = pack.receipt.lines.map((line, index) => `
    <li class="receipt-line">
      <span class="receipt-index">${String(index + 1).padStart(2, "0")}</span>
      <span class="receipt-copy"><strong>${escapeHtml(line.label)}</strong><small>${escapeHtml(line.detail)}</small></span>
      <span class="receipt-amount">${escapeHtml(line.amountUsdc)}<small>USDC</small></span>
      <span class="receipt-status ${escapeHtml(line.status)}">${escapeHtml(line.status)}</span>
    </li>`).join("");
  const settlementNote = pack.receipt.settlement === "simulated"
    ? "This is a UI simulation; no USDC moved."
    : pack.receipt.settlement === "partial-on-chain"
      ? "Buyer → ProofMesh is a real CAP payment; upstream evidence lines are intentionally simulated in Pilot Mode."
      : "Each line is backed by a CAP order.";
  return `
    <div class="pack-header"><div><p class="verdict">${escapeHtml(pack.overallVerdict)}</p><h2>Verification Pack</h2></div><div><div class="score">${Math.round(pack.confidence * 100)}%</div><div class="score-label">CONFIDENCE</div></div></div>
    <p class="summary">${escapeHtml(pack.executiveSummary)}</p>
    <section class="receipt">
      <div class="receipt-heading"><div><p class="eyebrow">CAP RECEIPT</p><h3>Order timeline</h3></div><span class="settlement ${escapeHtml(pack.receipt.settlement)}">${escapeHtml(pack.receipt.settlement)} settlement</span></div>
      <p class="receipt-note">Receipt ${escapeHtml(pack.receipt.receiptId)} · total workflow price ${escapeHtml(pack.receipt.totalPriceUsdc)} USDC. ${settlementNote}</p>
      <ol class="receipt-lines">${receiptLines}</ol>
    </section>
    <div class="evidence-list">${evidence}</div>
    ${pack.disagreements.map((item) => `<p class="disagreement">${escapeHtml(item)}</p>`).join("")}
    <p class="meta">${escapeHtml(pack.schemaVersion)} · ${escapeHtml(pack.provenance.executionMode)} · ${new Date(pack.provenance.generatedAt).toLocaleString()}</p>`;
}

function renderPack(pack) {
  result.innerHTML = verificationPackMarkup(pack);
}

function isVerificationPack(pack) {
  return pack && pack.schemaVersion === "proofmesh/v1" && Array.isArray(pack.evidence) && pack.receipt && Array.isArray(pack.receipt.lines);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  button.textContent = "Building evidence pack…";
  const formData = new FormData(form);
  const payload = Object.fromEntries([...formData.entries()].filter(([, value]) => value));
  const extraSources = String(payload.evidenceUrlsText || "").split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
  delete payload.evidenceUrlsText;
  if (extraSources.length) payload.evidenceUrls = extraSources;
  try {
    const response = await fetch("/v1/verification-packs", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not create a Verification Pack.");
    renderPack(body);
  } catch (error) {
    result.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
  } finally {
    button.disabled = false;
    button.innerHTML = "Generate verification pack <span>↗</span>";
  }
});

capOrderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = capOrderForm.elements.orderId;
  const orderId = input.value.trim();
  const submit = capOrderForm.querySelector("button");
  submit.disabled = true;
  submit.textContent = "Checking CROO order…";
  capOrderResult.innerHTML = "";
  try {
    const response = await fetch(`/v1/cap-orders/${encodeURIComponent(orderId)}`);
    const order = await response.json();
    if (!response.ok) throw new Error(order.error || "Could not look up this CAP order.");
    recordOrder(order);
    capOrderResult.innerHTML = `
      <div class="real-order">
        <div><span class="lookup-label">READ-ONLY CAP RECEIPT · ${escapeHtml(order.lookupScope)} VIEW</span><h3>${escapeHtml(order.status)}</h3></div>
        <span class="real-price">${escapeHtml(order.priceUsdc)} USDC</span>
        <dl><dt>Order</dt><dd>${escapeHtml(order.orderId)}</dd><dt>Negotiation</dt><dd>${escapeHtml(order.negotiationId)}</dd><dt>Payment</dt><dd>${order.txHash ? escapeHtml(order.txHash) : "No payment transaction recorded"}</dd><dt>Delivery</dt><dd>${order.hasDelivery ? "Available" : "Not delivered yet"}</dd></dl>
        ${isVerificationPack(order.deliveryPack) ? `<section class="imported-pack"><div class="imported-pack-label">DELIVERED VERIFICATION PACK</div>${verificationPackMarkup(order.deliveryPack)}</section>` : order.deliveryPreview ? `<pre>${escapeHtml(order.deliveryPreview)}</pre>` : ""}
      </div>`;
  } catch (error) {
    capOrderResult.innerHTML = `<p class="error">${escapeHtml(error.message)}</p>`;
  } finally {
    submit.disabled = false;
    submit.innerHTML = "Inspect real order <span>↗</span>";
  }
});

feedbackForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(feedbackForm);
  const orderId = String(data.get("orderId") || "").trim();
  const history = loadHistory();
  const index = history.findIndex((entry) => entry.orderId === orderId);
  if (index < 0) {
    historyElement.innerHTML = `<p class="error">Import this order before attaching feedback.</p>`;
    return;
  }
  history[index] = { ...history[index], rating: String(data.get("rating")), note: String(data.get("note") || "").trim(), feedbackAt: new Date().toISOString() };
  saveHistory(history);
  void saveRecordToServer(history[index]).catch(() => renderHistory());
  feedbackForm.reset();
  renderHistory();
});

exportHistoryButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), orders: loadHistory() }, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "proofmesh-pilot-evidence.json";
  link.click();
  URL.revokeObjectURL(link.href);
});

void hydrateHistory();
void renderRuntimeMode();
