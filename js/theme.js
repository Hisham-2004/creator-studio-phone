// Runs before the page is drawn, so there is no flash of the wrong colours.
// Inside Creator Studio it is always dark, in that program's colours.
(() => { if (location.pathname.startsWith('/script-studio/')) { document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.home = 'creator'; return; } let t; try { t = localStorage.kothachitroTheme; } catch { /* private mode */ } document.documentElement.dataset.theme = t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); })();
