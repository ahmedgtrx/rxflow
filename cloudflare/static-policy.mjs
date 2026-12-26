// Runtime-safe security header policy shared by Pages middleware and _headers.
// Inline hashes are reviewed, not automatically blessed from arbitrary HTML;
// the build generator verifies this set against the final staged pages.
export const expectedInlineHashes=Object.freeze([
  "'sha256-IHbWPi+4PnBFy0kVIWhroJclC8ujsNTcnuDFKJ6i4wA='",
  "'sha256-dEjJ/rubXaAxlCIOaFqu9LlDcmM34co67uAFs8jKIi0='",
  "'sha256-eGO34nKpQM32wuksYEMk7KxtkDo5fy9gdlKwKd9P5Zg='"
]);
export const contentSecurityPolicy=[
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  ["script-src 'self'",'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js',...expectedInlineHashes].join(' '),
  "script-src-attr 'none'",
  // Existing GSAP, SVG and layout styles require inline CSS. This exemption
  // is explicitly not available to JavaScript or inline event attributes.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://*.googleusercontent.com https://*.ggpht.com",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src 'self' https://drive.google.com https://www.youtube-nocookie.com",
  "media-src 'self' blob: data: https://media.ahmedsayed.app https://drive.google.com https://drive.usercontent.google.com https://*.googleusercontent.com https://sharepoint.com https://*.sharepoint.com https://1drv.ms",
  "manifest-src 'self'",
  "worker-src 'self'"
].join('; ');
export function staticHeaderPairs({reportOnly=false}={}) {
  return [
    ['Strict-Transport-Security','max-age=31536000'], // no subdomain/preload commitment
    ['X-Content-Type-Options','nosniff'],
    ['X-Frame-Options','DENY'],
    ['Referrer-Policy','strict-origin-when-cross-origin'], // existing YouTube embed needs referrer
    ['Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=()'],
    [reportOnly?'Content-Security-Policy-Report-Only':'Content-Security-Policy',contentSecurityPolicy]
  ];
}
export function addStaticSecurityHeaders(headers,options) {
  const result=new Headers(headers);
  for(const [name,value] of staticHeaderPairs(options))result.set(name,value);
  return result;
}