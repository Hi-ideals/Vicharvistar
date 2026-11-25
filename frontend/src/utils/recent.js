const KEY = 'recent_news';
export const getRecent = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export const addRecent = (item) => {
  try {
    const list = getRecent().filter((x) => x.slug !== item.slug);
    list.unshift({ slug: item.slug, title: item.title, image: item.image, lang: item.lang });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 8)));
  } catch { /* storage unavailable */ }
};
