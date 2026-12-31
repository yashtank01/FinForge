const ALLOWED_CATEGORIES = [
  'General',
  'Salary',
  'Housing',
  'Food',
  'Transport',
  'Investment',
  'Entertainment',
  'Utilities',
  'Shopping',
  'Healthcare',
];

const CATEGORY_KEYWORDS = {
  Salary: ['salary', 'payroll', 'stipend', 'freelance', 'bonus', 'paycheck', 'wage', 'dividend'],
  Food: [
    'food',
    'lunch',
    'dinner',
    'breakfast',
    'coffee',
    'cafe',
    'restaurant',
    'swiggy',
    'zomato',
    'grocery',
    'groceries',
    'snack',
    'pizza',
    'burger',
    'tea',
  ],
  Transport: [
    'uber',
    'ola',
    'rapido',
    'cab',
    'taxi',
    'metro',
    'bus',
    'train',
    'flight',
    'fuel',
    'petrol',
    'diesel',
    'parking',
    'toll',
    'auto',
    'transport',
  ],
  Housing: ['rent', 'mortgage', 'lease', 'maintenance', 'society', 'repair', 'furniture', 'housing'],
  Utilities: [
    'electricity',
    'water',
    'gas',
    'wifi',
    'internet',
    'broadband',
    'mobile',
    'recharge',
    'bill',
    'phone',
    'utilities',
  ],
  Entertainment: [
    'netflix',
    'spotify',
    'prime',
    'hotstar',
    'movie',
    'cinema',
    'game',
    'concert',
    'subscription',
    'youtube',
    'entertainment',
  ],
  Shopping: [
    'amazon',
    'flipkart',
    'myntra',
    'shopping',
    'clothes',
    'shoes',
    'mall',
    'electronics',
    'laptop',
  ],
  Healthcare: [
    'doctor',
    'hospital',
    'pharmacy',
    'medicine',
    'medical',
    'clinic',
    'dentist',
    'lab',
    'health',
    'healthcare',
    'gym',
  ],
  Investment: [
    'invest',
    'sip',
    'mutual fund',
    'stock',
    'stocks',
    'etf',
    'fd',
    'nps',
    'ppf',
    'gold',
    'crypto',
    'nifty',
    'zerodha',
    'groww',
    'investment',
  ],
};

/**
 * Infers a standard category from transaction title and type when no explicit category is supplied.
 */
function inferCategory(title, type) {
  const text = String(title || '').toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => text.includes(kw))) {
      return category;
    }
  }
  if (type === 'investment') return 'Investment';
  if (type === 'income') return 'Salary';
  return String(title || '').trim() || 'General';
}

module.exports = {
  ALLOWED_CATEGORIES,
  CATEGORY_KEYWORDS,
  inferCategory,
};
