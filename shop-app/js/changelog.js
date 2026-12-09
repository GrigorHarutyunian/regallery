import { changelogData } from "../data/changelog.js";

const LIVE_CHANGELOG_URL =
  "https://regallery.team/core/wp-json/reacgcore/v3/shopify/changelog";

const TAG_LABELS = {
  added: "Added",
  improved: "Improved",
  changed: "Changed",
  fixed: "Fixed",
  other: "Note",
};

const TAG_CLASSES = {
  added: "changelog-item__tag--added",
  improved: "changelog-item__tag--improved",
  changed: "changelog-item__tag--changed",
  fixed: "changelog-item__tag--fixed",
  other: "changelog-item__tag--other",
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function initChangelog() {
  const latestEl = document.getElementById("changelog-latest");
  const totalEl = document.getElementById("changelog-total");
  const searchInput = document.getElementById("changelog-search");
  const clearBtn = document.getElementById("changelog-search-clear");
  const filterBtns = Array.from(
    document.querySelectorAll(".changelog-filter-btn[data-type]"),
  );
  const contentEl = document.getElementById("changelog-content");

  if (!contentEl) return;

  let releases = changelogData;

  function updateMeta() {
    const latestRelease = releases[0];
    if (latestEl && latestRelease) {
      latestEl.innerHTML = `Latest: <strong>v${escapeHtml(latestRelease.version)}</strong> (${escapeHtml(latestRelease.date)})`;
    }
    if (totalEl) {
      totalEl.innerHTML = `Total Releases: <strong>${releases.length}</strong>`;
    }
  }

  updateMeta();

  let searchQuery = "";
  let selectedType = "all";
  let copiedVersion = null;
  let copiedTimer = null;

  function setFilter(type) {
    selectedType = type;
    filterBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.type === selectedType);
    });
    render();
  }

  function getFilteredReleases() {
    const query = searchQuery.trim().toLowerCase();

    return releases
      .map((release) => {
        const matchesVersion = Boolean(
          query &&
            (release.version.toLowerCase().includes(query) ||
              `v${release.version}`.toLowerCase().includes(query)),
        );

        const matchingItems = release.items.filter((item) => {
          const matchesType =
            selectedType === "all" || item.type === selectedType;
          if (!matchesType) return false;
          if (!query || matchesVersion) return true;
          return item.text.toLowerCase().includes(query);
        });

        if (matchingItems.length === 0) return null;
        return { ...release, items: matchingItems };
      })
      .filter(Boolean);
  }

  function render() {
    const filtered = getFilteredReleases();
    const isUnfiltered = !searchQuery.trim() && selectedType === "all";

    if (clearBtn) {
      clearBtn.hidden = !searchQuery;
    }

    if (filtered.length === 0) {
      contentEl.innerHTML = `
        <div class="changelog-empty">
          <h3>No matching changes found</h3>
          <p>Try searching for a different keyword or reset your filter.</p>
          <button type="button" id="changelog-reset" class="changelog-filter-btn active">
            Reset Filters
          </button>
        </div>
      `;
      const resetBtn = document.getElementById("changelog-reset");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          searchQuery = "";
          if (searchInput) searchInput.value = "";
          setFilter("all");
        });
      }
      return;
    }

    const cardsHtml = filtered
      .map((release, idx) => {
        const itemsHtml = release.items
          .map((item) => {
            const label = TAG_LABELS[item.type] || TAG_LABELS.other;
            const tagClass = TAG_CLASSES[item.type] || TAG_CLASSES.other;
            return `
              <li class="changelog-item">
                <button
                  type="button"
                  class="changelog-item__tag ${tagClass}"
                  data-filter-type="${escapeHtml(item.type)}"
                  title="Filter by ${escapeHtml(label)}"
                >${escapeHtml(label)}</button>
                <span>${escapeHtml(item.text)}</span>
              </li>`;
          })
          .join("");

        const latestBadge =
          idx === 0 && isUnfiltered
            ? '<span class="changelog-card__latest-badge">Latest</span>'
            : "";

        const copiedBadge =
          copiedVersion === release.version
            ? '<span class="changelog-card__copied">✓ Link copied</span>'
            : "";

        return `
          <article id="v${escapeHtml(release.version)}" class="changelog-card">
            <div class="changelog-card__header">
              <div class="changelog-card__version-group">
                <h2 class="changelog-card__version">
                  <a
                    href="#v${escapeHtml(release.version)}"
                    class="changelog-card__version-anchor"
                    data-copy-version="${escapeHtml(release.version)}"
                    title="Click to copy link"
                  >v${escapeHtml(release.version)}</a>
                </h2>
                ${latestBadge}
                ${copiedBadge}
              </div>
              ${
                release.date
                  ? `<span class="changelog-card__date">Released: ${escapeHtml(release.date)}</span>`
                  : ""
              }
            </div>
            <ul class="changelog-card__items">
              ${itemsHtml}
            </ul>
          </article>`;
      })
      .join("");

    contentEl.innerHTML = `<div class="changelog-timeline">${cardsHtml}</div>`;
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      render();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      searchQuery = "";
      if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
      }
      render();
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.type || "all");
    });
  });

  contentEl.addEventListener("click", (e) => {
    const tagBtn = e.target.closest("[data-filter-type]");
    if (tagBtn) {
      setFilter(tagBtn.dataset.filterType);
      return;
    }

    const versionLink = e.target.closest("[data-copy-version]");
    if (versionLink) {
      e.preventDefault();
      const version = versionLink.dataset.copyVersion;
      const baseUrl = window.location.href.split("#")[0];
      const url = `${baseUrl}#v${version}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          copiedVersion = version;
          render();
          if (copiedTimer) clearTimeout(copiedTimer);
          copiedTimer = setTimeout(() => {
            copiedVersion = null;
            render();
          }, 2000);
        });
      }
      window.history.replaceState(null, "", `#v${version}`);
    }
  });

  render();

  fetch(LIVE_CHANGELOG_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.releases) && data.releases.length > 0) {
        releases = data.releases;
        updateMeta();
        render();
      }
    })
    .catch(() => {
      // Keep bundled changelogData fallback on network/offline errors.
    });

  if (window.location.hash) {
    const targetId = window.location.hash.slice(1);
    setTimeout(() => {
      const target = document.getElementById(targetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 100);
  }
}

initChangelog();
