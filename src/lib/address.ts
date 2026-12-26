// The address of what is open. A website saved to a folder keeps it differently (src/saved/stand-ins.tsx).
export const canFetch = true;
export const at = () => ({ path: location.pathname, query: location.search });
export const show = (href: string) => window.history.pushState(null, "", href);
// Takes the place of what is open, so going back skips it
export const swap = (href: string) => window.history.replaceState(null, "", href);
