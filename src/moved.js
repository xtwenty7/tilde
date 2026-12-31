/**
 * The old address, and www. They don't hold a site any more. Everyone is sent to the same page on tildechicken.com.
 * It has a Worker of its own, so the site itself still runs no code for its pages. Publish it with: npm run deploy:moved
 */
const HOME = "https://tildechicken.com";

export default {
  fetch(request) {
    const { pathname, search } = new URL(request.url);
    return new Response(null, { status: 301, headers: {
      "Location": HOME + pathname + search,          // always our own address in front, whatever was asked for
      "Cache-Control": "public, max-age=3600",
      "Referrer-Policy": "no-referrer",
      "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
    } });
  },
};
