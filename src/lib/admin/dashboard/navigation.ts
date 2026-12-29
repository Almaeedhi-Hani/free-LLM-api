export type Tab =
  | 'home'
  | 'contact'
  | 'package_requests'
  | 'content'
  | 'reviews'
  | 'editorial'
  | 'impact'
  | 'published_links'
  | 'settings'
  | 'visibility'
  | 'cookies'
  | 'integrations';

export const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'الرئيسية', icon: '📊' },

  { key: 'content', label: 'محتوى الموقع', icon: '📝' },
  { key: 'reviews', label: 'اعتماد المسودات', icon: '🔍' },
  { key: 'editorial', label: 'تطوير جميع صفحات الموقع', icon: '📚' },
  { key: 'impact', label: 'مركز المحتوى والأثر', icon: '📊' },
  { key: 'published_links', label: 'المحتوى المنشور: الروابط', icon: '🔗' },
  { key: 'contact', label: 'التواصل', icon: '📞' },
  { key: 'package_requests', label: 'طلبات الباقات', icon: '📥' },
  { key: 'visibility', label: 'SEO وظهور الذكاء الاصطناعي', icon: '📈' },
  { key: 'cookies', label: 'إدارة الكوكيز', icon: '🍪' },
  { key: 'integrations', label: 'SEO والتكاملات', icon: '🔗' },
  { key: 'settings', label: 'الإعدادات', icon: '⚙️' },
];

export type AdminHub='overview'|'contentHub'|'measurement'|'customers'|'operations';
/** Seven visible top-level destinations, preserving every existing editable
 * screen as a subordinate tab. No records or API endpoints are deleted. */
export const NAV_HUBS:{key:AdminHub;label:string;icon:string;landing:Tab;tabs:Tab[]}[]=[
  {key:'overview',label:'الرئيسية',icon:'📊',landing:'home',tabs:['home']},
  {key:'contentHub',label:'المحتوى والنشر',icon:'📝',landing:'impact',tabs:['impact','editorial','reviews','content','published_links']},
  {key:'measurement',label:'القياس والظهور',icon:'📈',landing:'visibility',tabs:['visibility']},
  {key:'customers',label:'طلبات العملاء',icon:'👥',landing:'package_requests',tabs:['package_requests']},
  {key:'operations',label:'التشغيل والإعدادات',icon:'⚙️',landing:'settings',tabs:['settings','contact','cookies','integrations']}
];
