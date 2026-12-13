export const onRequest: PagesFunction = async (context) => {
  const url = new URL(context.request.url);

  // Let Vite assets under /v2/assets/* (and any direct file with an extension) serve directly.
  if (url.pathname.startsWith('/v2/assets/') || /\.[a-z0-9]+$/i.test(url.pathname)) {
    return context.next();
  }

  // Serve V2 SPA entry while keeping the requested /v2/... path intact for BrowserRouter.
  const indexRes = await context.env.ASSETS.fetch(new URL('/v2/index.html', url.origin));
  const res = new Response(indexRes.body, indexRes);
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  res.headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
  return res;
};
