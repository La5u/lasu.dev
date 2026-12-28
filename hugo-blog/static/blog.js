const filters = document.querySelector(".cats");
const posts = Array.from(document.querySelectorAll("#posts-list > li"));
const count = document.getElementById("post-count");
const languages = document.querySelectorAll(".site-nav__languages [data-filters]");
const matches = (element, key) => element.dataset.filters.split("|").includes(key);

function showCategory() {
  const value = new URLSearchParams(location.search).get("category")?.toLowerCase();
  const key = value && posts.some(post => matches(post, value)) ? value : "all";
  const topic = Array.from(filters.children).find(button => button.dataset.filter === key);

  for (const button of filters.children) {
    button.setAttribute("aria-pressed", button === topic);
  }

  let visible = 0;
  for (const post of posts) {
    post.hidden = key !== "all" && !matches(post, key);
    if (!post.hidden) visible++;
  }
  // Old tag links can select a narrower set than any of the topic buttons.
  count.textContent = (topic ? "" : key + " · ") + visible + " / " + posts.length;
  count.classList.toggle("sr-only", key === "all");

  for (const link of languages) {
    const url = new URL(link.href);
    if (matches(link, key)) url.searchParams.set("category", key);
    else url.searchParams.delete("category");
    link.href = url;
  }
}

filters.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.getAttribute("aria-pressed") === "true") return;
  const key = button.dataset.filter;
  const url = new URL(location.href);
  if (key === "all") url.searchParams.delete("category");
  else url.searchParams.set("category", key);
  history.pushState(null, "", url);
  showCategory();
});

window.addEventListener("popstate", showCategory);
showCategory();
filters.hidden = false;
