// Playlist progress rides on the lecture store with its own id namespace, so
// it syncs per account exactly like a lecture tick and never adds to the
// module's lecture count.
function youtubeLectureId(playlist, video) {
  return `yt:${playlist.id}:${video.id}`;
}

function createYoutubePlaylist(playlist, progress, createDisclosure) {
  const completed = progress.ids;
  const ids = playlist.videos.map(video => youtubeLectureId(playlist, video));
  const done = () => ids.filter(id => completed.has(id)).length;
  const row = createDisclosure(playlist.title, "", `youtube-${playlist.id}`,
    `${playlist.channel} · ${playlist.videos.length} videos`, true, {
      label: `Mark every lecture in ${playlist.title} finished`,
      checked: () => ids.every(id => completed.has(id)),
      partial: () => ids.some(id => completed.has(id)) && !ids.every(id => completed.has(id)),
      onChange: checkbox => {
        // Read the state once: every set() re-renders this row, and the
        // re-render would rewrite the box before the next iteration reads it.
        const checked = checkbox.checked;
        for (const id of ids) progress.set(id, checked);
      }
    });
  row.details.className = "youtube-playlist";

  // A video whose owner blocks embedding cannot play in a frame. It is still
  // listed, and it opens on YouTube in a new tab, so no row here is ever a
  // dead player.
  const inline = playlist.videos.filter(video => video.embed !== false);

  const player = document.createElement("div");
  player.className = "youtube-player";
  player.id = `youtube-player-${playlist.id}`;
  const makeFrame = (src, title) => {
    const frame = document.createElement("div");
    frame.className = "youtube-frame";
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${src}`;
    iframe.title = title;
    iframe.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    frame.append(iframe);
    return frame;
  };
  let activeVideoFrame = null;
  let activeVideoItem = null;
  let playButton;
  const clearPlayer = () => {
    if (activeVideoFrame) {
      activeVideoFrame.remove();
      activeVideoItem.style.flexWrap = "";
      activeVideoFrame = null;
      activeVideoItem = null;
    }
    player.replaceChildren(playButton);
  };
  if (inline.length === playlist.videos.length) {
    playButton = createTextElement("button", `Play these ${playlist.videos.length} videos here`);
    playButton.type = "button";
    playButton.className = "segment-button youtube-play";
    playButton.addEventListener("click", () => {
      // The player loads on request, so opening the Library costs no YouTube
      // requests and no player cookies until someone actually watches.
      clearPlayer();
      const frame = makeFrame(`videoseries?list=${encodeURIComponent(playlist.playlistId)}`, playlist.title);
      player.append(frame);
    });
  } else {
    // A series with blocked videos cannot play end to end in one frame, so
    // the whole-series action hands over to the playlist on YouTube.
    playButton = createTextElement("a", inline.length
      ? "Watch the full series on YouTube"
      : `Watch these ${playlist.videos.length} videos on YouTube`);
    playButton.href = playlist.url;
    playButton.target = "_blank";
    playButton.rel = "noopener";
    playButton.className = "segment-button youtube-play";
  }
  player.append(playButton);

  const list = document.createElement("ul");
  list.className = "outline-lectures youtube-lectures";
  for (const video of playlist.videos) {
    const item = document.createElement("li");
    const blocked = video.embed === false;
    const link = createTextElement("a", video.title);
    if (blocked) {
      link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
      link.target = "_blank";
      link.rel = "noopener";
      link.title = "Opens on YouTube";
      link.setAttribute("aria-label", `Open ${video.title} on YouTube`);
    } else {
      link.href = `#${player.id}`;
      link.setAttribute("role", "button");
      link.setAttribute("aria-label", `Play ${video.title} inline`);
      link.addEventListener("click", event => {
        event.preventDefault();
        clearPlayer();
        const frame = makeFrame(`${encodeURIComponent(video.id)}?autoplay=1`, video.title);
        frame.style.flex = "1 0 100%";
        frame.style.width = "100%";
        item.style.flexWrap = "wrap";
        item.append(frame);
        activeVideoFrame = frame;
        activeVideoItem = item;
      });
      link.addEventListener("keydown", event => {
        if (event.key === " ") {
          event.preventDefault();
          link.click();
        }
      });
    }
    item.append(createCompletionCheckbox("lecture", youtubeLectureId(playlist, video), video.title, progress), link);
    list.append(item);
  }

  row.content.append(player, list);
  function update() {
    const count = done();
    row.counter.textContent = `${count}/${ids.length}`;
    row.counter.title = `${count} of ${ids.length} videos watched`;
    row.bar.max = ids.length || 1;
    setProgressValue(row.bar, count);
    row.checkbox.checked = count === ids.length;
    row.checkbox.indeterminate = count > 0 && count < ids.length;
  }
  progress.subscribe(update);
  update();
  return row.details;
}

export function createYoutubeSection(entry, progress, createDisclosure) {
  const playlists = entry.playlists ?? [];
  const ids = playlists.flatMap(playlist => playlist.videos.map(video => youtubeLectureId(playlist, video)));
  const total = ids.length;
  const row = createDisclosure("", "", `youtube-${entry.moduleId}`,
    `${playlists.length} ${playlists.length === 1 ? "playlist" : "playlists"} · ${total} videos`, true);
  row.details.className = "youtube-branch";
  const icon = document.createElement("img");
  icon.src = "assets/youtube-icon.png";
  icon.alt = "YouTube";
  icon.width = 34;
  icon.height = 24;
  icon.decoding = "async";
  icon.style.display = "block";
  icon.style.objectFit = "contain";
  row.details.querySelector(".outline-title").append(icon);
  for (const playlist of playlists) row.content.append(createYoutubePlaylist(playlist, progress, createDisclosure));
  function update() {
    const count = ids.filter(id => progress.ids.has(id)).length;
    row.counter.textContent = `${count}/${total}`;
    row.counter.title = `${count} of ${total} videos watched`;
    row.bar.max = total || 1;
    setProgressValue(row.bar, count);
  }
  progress.subscribe(update);
  update();
  return row.details;
}
