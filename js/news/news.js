import { mountTabs, enterView } from "../shared/view-tabs.js";

const newsHeading = document.getElementById("news-heading");
const newsStatus = document.getElementById("news-status");
const itemsList = document.getElementById("items-list");
const readList = document.getElementById("read-items");
let newsSemester;
let newsProgress;
let newsData;
let adminReady;
let editor;

function setUpdateCount(kind, count) {
  feeds.update(kind, { count });
  showUpdatesBadge(kind, count);
}

function displayAnnouncements() {
  if (!newsData) return;
  const general = newsData.items.filter(item => !item.subjectIds?.length)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  itemsList.replaceChildren();
  readList.replaceChildren();
  for (const item of general) {
    const menu = editor && createAdminMenu(item, editor.itemControls(item));
    const row = renderBulletinItem(item, newsProgress, menu);
    if (item.updatedAt) {
      const date = new Date(item.updatedAt);
      const time = adminEl("time", "update-meta", "Updated " + date.toLocaleString("en-GB", {
        day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Cairo"
      }));
      time.dateTime = item.updatedAt;
      row.querySelector("label").after(time);
    }
    (newsProgress.ids.has(item.id) ? readList : itemsList).append(row);
  }
  const unread = itemsList.childElementCount;
  setUpdateCount("news", unread);
  readList.parentElement.querySelector("summary").textContent = "Read announcements (" + readList.childElementCount + ")";
  if (!unread) itemsList.append(adminEl("li", "empty-message", general.length ? "All caught up." : "No general announcements yet."));
}

async function openNews() {
  if (!newsData) showSkeleton(newsStatus, "Loading news…");
  try {
    newsData = await loadBulletin(newsSemester);
    newsStatus.textContent = newsData.useOriginal ? "Showing the original semester bulletin." : "";
    // An admin-only control that fails to build must not take the news feed
    // with it: the announcements are still readable without the editing tools.
    if (newsData.writable && !editor && await adminReady) {
      try {
        editor = createBulletinEditor({
          semester: newsSemester, getData: () => newsData, reload: openNews,
          statusHost: document.getElementById("news-feed")
        });
        editor.attachItems(document.querySelector("#news-feed .update-heading"), itemsList);
        if (await rxOwnerReady) buildAdminsPanel(editor.say);
      } catch (error) {
        console.error("Admin controls could not be built", error);
        editor = null;
      }
    }
    if (editor && newsData.canImport) {
      const button = adminButton("Import missing bulletin entries", "admin-button", async () => {
        button.disabled = true;
        try {
          await newsData.ensureStored();
          await openNews();
        } catch (error) {
          button.disabled = false;
          editor.say(error.message, true);
        }
      });
      newsStatus.append(" ", button);
    }
    displayAnnouncements();
  } catch (error) {
    newsStatus.textContent = "Could not refresh news. ";
    newsStatus.append(adminButton("Retry", "admin-button", openNews));
  }
}

const assignments = document.querySelector(".assignment-panel");
const newsFeed = document.getElementById("news-feed");
const initialFeed = location.hash === "#news-feed" ? "news" : "all";
assignments.hidden = initialFeed === "news";
const feeds = mountTabs(document.querySelector(".updates-filter"), [
  { value: "all", label: "All", attributes: { "data-feed": "all" } },
  { value: "assignments", label: "Assignments", count: 0, attributes: { "data-feed": "assignments" } },
  { value: "news", label: "News", count: 0, attributes: { "data-feed": "news" } }
], initialFeed, (value, direction) => {
  assignments.hidden = value === "news";
  newsFeed.hidden = value === "assignments";
  if (!assignments.hidden) enterView(assignments, direction);
  if (!newsFeed.hidden) enterView(newsFeed, direction);
});

whenSignedIn(async () => {
  newsSemester = getSelectedSemester();
  newsHeading.textContent = "Semester " + newsSemester + " Updates";
  adminReady = rxIsSemesterAdmin(newsSemester);
  newsProgress = progressStore("news", newsSemester);
  const ids = new Set(new URLSearchParams(location.search).getAll("item"));
  if (!ids.size) {
    newsData = semesterCache(newsSemester, "bulletin").read();
    if (newsData) {
      newsStatus.replaceChildren();
      displayAnnouncements();
    }
  }
  newsProgress.subscribe(displayAnnouncements);
  await Promise.all([openAssignments(newsSemester, adminReady, setUpdateCount), openNews(), newsProgress.refresh()]);
  if (initialFeed === "news") revealBulletinItems(newsFeed, ids, "news");
}).catch(() => showRetry("Could not load semester news."));
