export const settings = {
  series4kEnabled: true,
  movie4kEnabled: true,
  partialRequestsEnabled: true,
};
export const seasons = (n) =>
  Array.from({ length: n }, (_, i) => ({
    seasonNumber: i + 1,
    episodeCount: 6,
    airDate: "2020-01-01",
  }));
export function card(type, id, base = "") {
  return `<div data-testid="title-card"><div role="link"><div class="poster">SYNTHETIC · ${id}</div><a href="${base}/${type}/${id}"><div>2024</div><h1 data-testid="title-card-title">Title ${id}</h1><div>Sample synopsis</div></a><div><button class="native" onclick="window.native++">Request</button></div><button class="watch" onclick="window.watch++">Watchlist</button></div></div>`;
}
export function html(base = "", count = 4) {
  return `<!doctype html><meta charset="utf-8"><meta name=viewport content="width=device-width"><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ assetPrefix: base, props: { currentSettings: settings } })}</script><style>.text-indigo-400{color:#818cf8}.bg-indigo-600{background:#4f46e5}body{background:#080f1f;color:white;font:16px system-ui;margin:4vw}main{max-width:1150px}section>div{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:18px}a{color:white;text-decoration:none}h1{font-size:20px;margin:6px 0}button{background:#273550;border-radius:8px;padding:9px;color:white;border:0;margin:3px}.poster{background:linear-gradient(155deg,#3d5676,#40317b);height:135px;display:grid;place-items:center;letter-spacing:2px;font-size:12px;margin-bottom:10px}.sidebar{width:222px;background:#111827;position:fixed;inset:0 auto 0 0;padding:24px 16px}.sidebar nav a{display:flex;gap:12px;padding:8px;align-items:center;font:500 18px/24px system-ui}.sidebar nav a::before{content:"";width:20px;height:20px;border:2px solid #9ca3af;border-radius:6px}.sidebar nav>*{margin:16px 0 0}.sidebar nav a:first-child{background:linear-gradient(135deg,#4f46e5,#9333ea);border-radius:6px}.sidebar h2{padding:0 8px;margin-bottom:40px}main{margin-left:250px}@media(max-width:710px){main{margin:0}.sidebar{position:static;width:auto}.sidebar a,.sidebar h2{display:none!important}}</style><aside class="sidebar"><h2>Seerr</h2><nav><a aria-current="page" href="${base}/">Discover</a><a href="${base}/discover/movies">Movies</a><a href="${base}/discover/tv">Series</a><a href="${base}/requests">Requests</a><a data-testid="sidebar-menu-settings" href="${base}/settings">Settings</a></nav></aside><script>window.native=0;window.watch=0</script><main><h1>Discover · Local fixtures</h1><section><h2>Trending</h2><div>${Array.from({ length: count }, (_, i) => card(i === 1 ? "tv" : "movie", i === 2 ? 1 : i + 1, base)).join("")}</div></section></main>`;
}
