// A Drive file opens inside the page; "Open in Drive" is the way out to the
// real thing. A folder has no preview, so it keeps the plain new-tab link.

const DRIVE_FILE_PATH = /\/file\/d\/([\w-]{10,})/;

function driveFileId(url) {
  try {
    const parsed = new URL(url, location.href);
    if (!/(^|\.)drive\.google\.com$/.test(parsed.hostname)) return "";
    return parsed.pathname.match(DRIVE_FILE_PATH)?.[1] ?? parsed.searchParams.get("id") ?? "";
  } catch {
    return "";
  }
}

function sourcePreviewDialog() {
  let dialog = document.getElementById("source-preview");
  if (dialog) return dialog;

  dialog = document.createElement("dialog");
  dialog.id = "source-preview";
  dialog.className = "source-preview";
  dialog.innerHTML = `
    <div class="source-preview-bar">
      <span class="source-preview-title"></span>
      <a class="source-preview-open" target="_blank" rel="noopener">Open in Drive</a>
      <button class="source-preview-close" type="button" aria-label="Close preview">×</button>
    </div>
    <iframe class="source-preview-frame" title="Drive preview" loading="lazy"></iframe>`;

  const frame = dialog.querySelector(".source-preview-frame");
  dialog.querySelector(".source-preview-close").addEventListener("click", () => dialog.close());
  // A hidden iframe keeps its player alive: empty it when the dialog closes.
  dialog.addEventListener("close", () => { frame.src = "about:blank"; });
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  document.body.append(dialog);
  return dialog;
}

function openSourcePreview(url, label) {
  const id = driveFileId(url);
  if (!id) {
    window.open(url, "_blank", "noopener");
    return;
  }
  const dialog = sourcePreviewDialog();
  dialog.querySelector(".source-preview-title").textContent = label || "Lecture";
  dialog.querySelector(".source-preview-open").href = `https://drive.google.com/file/d/${id}/view`;
  dialog.querySelector(".source-preview-frame").src = `https://drive.google.com/file/d/${id}/preview`;
  if (!dialog.open) dialog.showModal();
}
