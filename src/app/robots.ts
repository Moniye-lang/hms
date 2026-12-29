export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/admin/',
          '/room-staff',
          '/room-staff/',
          '/stock-staff',
          '/stock-staff/',
          '/menu-admin',
          '/menu-admin/',
          '/staff',
          '/staff/',
          '/portal-access',
          '/guest',
          '/guest/',
          '/api/',
        ],
      },
    ],
    sitemap: 'https://www.paramountplaceng.com/sitemap.xml',
    host: 'https://www.paramountplaceng.com',
  };
}
