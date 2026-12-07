// NetBijak.com - Home 首页逻辑（读取静态JSON，不再问Supabase）

const WHATSAPP_NUMBER = "60178835110";

function initHomePage() {
  const searchBtn = document.getElementById("search-btn");
  const searchInput = document.getElementById("search-input");
  if (!searchBtn) return;

  searchBtn.addEventListener("click", performSearch);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") performSearch();
  });

  renderProviderGrid();
  renderLatestArticles();
}

async function performSearch() {
  const input = document.getElementById("search-input");
  const keyword = input.value.trim().toLowerCase();
  if (!keyword) return;

  const resultsSection = document.getElementById("results-section");
  const resultsGrid = document.getElementById("results-grid");
  const resultsTitleEl = document.getElementById("results-title");

  resultsSection.classList.remove("hidden");
  resultsTitleEl.textContent = `${t("search_results_for")} "${keyword}"`;
  resultsGrid.innerHTML = `<p style="color:#94a3b8">Loading...</p>`;
  resultsSection.scrollIntoView({ behavior: "smooth" });

  const allPlans = await fetchStaticData("plans");
  const allArticles = await fetchStaticData("articles");
  const lang = getCurrentLang();

  const matchedPlans = allPlans
    .filter((p) => isPlanCurrentlyPublished(p))
    .filter((p) => {
      const name = (p.name || "").toLowerCase();
      const tagline = (p.tagline || "").toLowerCase();
      const features = (p.features || "").toLowerCase();
      const downloadSpeed = (p.download_speed || "").toLowerCase();
      return name.includes(keyword) || tagline.includes(keyword) || features.includes(keyword) || downloadSpeed.includes(keyword);
    })
    .sort((a, b) => a.promo_price - b.promo_price)
    .slice(0, 12);

  const matchedArticles = allArticles
    .filter((a) => a.language === lang)
    .filter((a) => {
      const title = (a.title || "").toLowerCase();
      const content = (a.content || "").replace(/<[^>]*>/g, " ").toLowerCase();
      const summary = (a.ai_summary || "").toLowerCase();
      return title.includes(keyword) || content.includes(keyword) || summary.includes(keyword);
    })
    .sort((a, b) => new Date(b.publish_at || b.created_at) - new Date(a.publish_at || a.created_at))
    .slice(0, 8);

  if (matchedPlans.length === 0 && matchedArticles.length === 0) {
    resultsGrid.innerHTML = `<p style="color:#94a3b8;padding:2rem;text-align:center">${t("no_results")}</p>`;
    return;
  }

  let html = "";

  if (matchedPlans.length > 0) {
    const lowestPrice = Math.min(...matchedPlans.map((p) => p.promo_price));
    html += `<div class="search-results-plans">${matchedPlans.map((plan) => buildResultCard(plan, plan.promo_price === lowestPrice)).join("")}</div>`;
  }

  if (matchedArticles.length > 0) {
    html += `
      <h3 class="search-results-articles-heading">${t("search_results_articles_heading")}</h3>
      <div class="search-results-articles">${matchedArticles.map((a) => buildArticleMiniCard(a)).join("")}</div>
    `;
  }

  resultsGrid.innerHTML = html;
}

async function renderProviderGrid() {
  const gridEl = document.getElementById("provider-browse-grid");
  if (!gridEl) return;

  gridEl.innerHTML = `<p style="color:#94a3b8">Loading...</p>`;

  const allProviders = await fetchStaticData("providers");
  const filtered = allProviders.filter((p) => p.is_active && !p.slug.includes("-business"));

  if (filtered.length === 0) {
    gridEl.innerHTML = `<p style="color:#94a3b8">${t("no_results")}</p>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map(
      (p) => `
    <a href="../${p.slug}/" class="provider-browse-card" style="border-color:${p.color_hex}">
      <span class="provider-browse-info">
        ${p.logo_url ? `<img src="${ROOT_PATH}${p.logo_url.replace(/^\//, "")}" alt="${p.name}" class="provider-logo-img" />` : ""}
        <span class="provider-browse-name" style="color:${p.color_hex}">${p.name}</span>
      </span>
      <span class="provider-browse-arrow">→</span>
    </a>
  `
    )
    .join("");
}

// ===== 最新文章横向轮播 =====
async function renderLatestArticles() {
  const trackEl = document.getElementById("latest-articles-track");
  const sectionEl = document.getElementById("latest-articles-section");
  if (!trackEl) return;

  const lang = getCurrentLang();
  const allArticles = await fetchStaticData("articles");

  const filtered = allArticles
    .filter((a) => a.language === lang)
    .sort((a, b) => new Date(b.publish_at || b.created_at) - new Date(a.publish_at || a.created_at))
    .slice(0, 8);

  if (filtered.length === 0) {
    if (sectionEl) sectionEl.classList.add("hidden");
    return;
  }

  trackEl.innerHTML = filtered.map((a) => buildArticleMiniCard(a)).join("");

  const prevBtn = document.getElementById("latest-articles-prev");
  const nextBtn = document.getElementById("latest-articles-next");
  if (prevBtn && nextBtn) {
    prevBtn.addEventListener("click", () => {
      trackEl.scrollBy({ left: -280, behavior: "smooth" });
    });
    nextBtn.addEventListener("click", () => {
      trackEl.scrollBy({ left: 280, behavior: "smooth" });
    });
  }
}

function buildArticleMiniCard(article) {
  const dateStr = new Date(article.publish_at || article.created_at).toLocaleDateString();
  const excerpt = (article.content || "").replace(/<[^>]*>/g, "").slice(0, 80);
  const typeLabel = article.article_type === "news" ? "News" : "Article";

  return `
    <a href="blog/${article.slug}/" class="latest-article-card">
      <div class="latest-article-img-wrap">
        ${article.cover_image_url ? `<img src="${article.cover_image_url}" alt="${article.title}" />` : `<div class="latest-article-placeholder">📰</div>`}
        <span class="latest-article-badge">${typeLabel}</span>
      </div>
      <div class="latest-article-body">
        <div class="latest-article-date">${dateStr}</div>
        <div class="latest-article-title">${article.title}</div>
        <p class="latest-article-excerpt">${excerpt}${excerpt.length >= 80 ? "..." : ""}</p>
      </div>
    </a>
  `;
}

function buildResultCard(plan, isBest) {
  const provider = plan.providers;
  const color = provider ? provider.color_hex : "#14b8a6";
  const providerName = provider ? provider.name : plan.provider;
  const providerSlug = provider ? provider.slug : "";
  const logoUrl = provider ? provider.logo_url : "";

  const waMsg = plan.whatsapp_ref || `Hi NetBijak, I'm interested in ${plan.name}`;
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMsg)}`;
  const detailLink = `../${providerSlug}/${plan.slug}/`;

  return `
    <div class="result-card" style="border-color:${color}">
      ${isBest ? `<div class="best-badge">💰 ${t("best_badge")}</div>` : ""}
      <div style="height:5px;background:${color}"></div>
      <div class="result-card-body">
        <div class="result-card-header">
          ${logoUrl ? `<img src="${ROOT_PATH}${logoUrl.replace(/^\//, "")}" alt="${providerName}" class="provider-logo-img" />` : ""}
          <span class="result-provider-name" style="color:${color}">${providerName}</span>
        </div>
        <div class="result-plan-name">${plan.name}</div>
        ${plan.tagline ? `<div class="result-tagline">${plan.tagline}</div>` : ""}
        <div class="result-price" style="color:${color}">
          RM${plan.promo_price}<small>${t("per_month")}</small>
        </div>
        <div class="result-speed-row">
          <span>⬇ ${plan.download_speed}</span>
          <span>⬆ ${plan.upload_speed}</span>
        </div>
        <div class="result-contract">${t("contract_label")}: ${plan.contract_months} ${t("months_label")}</div>
        <div class="result-actions">
          <a href="${detailLink}" class="btn-view-details">${t("view_details")}</a>
          <a href="${waLink}" target="_blank" class="wa-btn">${t("apply_whatsapp")}</a>
        </div>
      </div>
    </div>
  `;
}

document.addEventListener("DOMContentLoaded", initHomePage);

// ===== 首页悬浮 WhatsApp 按钮 =====
function renderFloatingWhatsAppButton() {
  if (document.getElementById("floating-wa-btn")) return;

  const waNumber = "60178835110";
  const message =
    "Hi NetBijak, I want to check Fibre coverage & claim the RM50/RM500 TNG eWallet promo.\n" +
    "Preferred Telco (Maxis / Unifi / CelcomDigi): \n" +
    "My Postcode / Condo Name: ";

  const link = document.createElement("a");
  link.id = "floating-wa-btn";
  link.className = "floating-wa-btn";
  link.href = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
  link.target = "_blank";
  link.rel = "noopener";
  link.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
    <span>Apply Fibre · Get TNG credit</span>
  `;

  document.body.appendChild(link);
  document.body.classList.add("has-floating-wa");
}

document.addEventListener("DOMContentLoaded", renderFloatingWhatsAppButton);