const BASE_URL = 'https://www.paramountplaceng.com';

type ChangeFrequency = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

export default function sitemap() {
  const lastModified = new Date();

  const publicRoutes: Array<{
    path: string;
    changeFrequency: ChangeFrequency;
    priority: number;
  }> = [
    { path: '', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/rooms', changeFrequency: 'weekly', priority: 0.95 },
    { path: '/booking', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/menu', changeFrequency: 'daily', priority: 0.9 },
    { path: '/dining', changeFrequency: 'weekly', priority: 0.85 },
    { path: '/amenities', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/gallery', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.7 },
  ];

  return publicRoutes.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
