const sendForm = document.getElementById("sendForm");
const sendStatus = document.getElementById("sendStatus");
const refreshInboxBtn = document.getElementById("refreshInboxBtn");
const inboxStatus = document.getElementById("inboxStatus");
const inboxList = document.getElementById("inboxList");
const reader = document.getElementById("reader");

sendForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  sendStatus.textContent = "Sending...";
  sendStatus.className = "status";

  const payload = {
    to: document.getElementById("to").value.trim(),
    subject: document.getElementById("subject").value.trim(),
    message: document.getElementById("message").value.trim()
  };

  try {
    const response = await fetch("/.netlify/functions/sendMail", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(data.message || "Failed to send email.");
    }

    sendStatus.textContent = data.message || "Email sent successfully.";
    sendStatus.className = "status success";
    sendForm.reset();
  } catch (error) {
    sendStatus.textContent = error.message || "Something went wrong.";
    sendStatus.className = "status error";
  }
});

refreshInboxBtn.addEventListener("click", loadInbox);

async function loadInbox() {
  inboxStatus.textContent = "Loading inbox...";
  inboxStatus.className = "status muted";
  inboxList.innerHTML = "";

  try {
    const response = await fetch("/.netlify/functions/readInbox");
    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(data.message || "Failed to load inbox.");
    }

    const emails = Array.isArray(data.emails) ? data.emails : [];
    inboxStatus.textContent = `Loaded ${emails.length} email(s).`;
    inboxStatus.className = "status success";

    if (!emails.length) {
      inboxList.innerHTML = `<div class="reader-empty">Inbox is empty.</div>`;
      return;
    }

    inboxList.innerHTML = emails
      .map(
        (email) => `
          <div class="email-item" data-uid="${escapeHtml(email.uid || "")}">
            <div class="email-item-subject">${escapeHtml(email.subject || "(No Subject)")}</div>
            <div class="email-item-from">From: ${escapeHtml(email.from || "Unknown sender")}</div>
            <div class="email-item-date">${escapeHtml(formatDate(email.date))}</div>
          </div>
        `
      )
      .join("");

    document.querySelectorAll(".email-item").forEach((item) => {
      item.addEventListener("click", async () => {
        document.querySelectorAll(".email-item").forEach((card) => card.classList.remove("active"));
        item.classList.add("active");
        await loadEmail(item.dataset.uid);
      });
    });
  } catch (error) {
    inboxStatus.textContent = error.message || "Something went wrong.";
    inboxStatus.className = "status error";
    inboxList.innerHTML = `<div class="reader-empty">Could not load inbox.</div>`;
  }
}

async function loadEmail(uid) {
  if (!uid) {
    reader.innerHTML = `<div class="reader-empty">Missing email UID.</div>`;
    return;
  }

  reader.innerHTML = `<div class="reader-empty">Loading email...</div>`;

  try {
    const response = await fetch(`/.netlify/functions/readEmail?uid=${encodeURIComponent(uid)}`);
    const data = await safeJson(response);

    if (!response.ok) {
      throw new Error(data.message || "Failed to load email.");
    }

    const email = data.email || {};

    reader.innerHTML = `
      <h3>${escapeHtml(email.subject || "(No Subject)")}</h3>
      <div class="reader-meta"><strong>From:</strong> ${escapeHtml(email.from || "Unknown sender")}</div>
      <div class="reader-meta"><strong>To:</strong> ${escapeHtml(email.to || "")}</div>
      <div class="reader-meta"><strong>Date:</strong> ${escapeHtml(formatDate(email.date))}</div>
      <div class="reader-body">${escapeHtml(email.text || "No plain text content available.")}</div>
    `;
  } catch (error) {
    reader.innerHTML = `<div class="reader-empty error">${escapeHtml(error.message || "Failed to load email.")}</div>`;
  }
}

async function safeJson(response) {
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

function formatDate(value) {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
