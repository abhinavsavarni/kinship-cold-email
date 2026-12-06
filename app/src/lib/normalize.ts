/**
 * Canonicalisation of institutions, companies, skills and sectors.
 * Used both by the rule-based CV extractor and to compare user facts against founder facts,
 * so "Indian Institute of Technology, Bombay", "IIT-B" and "IITB" all become "IIT Bombay".
 */

const IIT_CAMPUSES = [
  "Bombay", "Delhi", "Madras", "Kanpur", "Kharagpur", "Roorkee", "Guwahati", "Hyderabad", "BHU",
  "Indore", "Gandhinagar", "Ropar", "Patna", "Jodhpur", "Mandi", "Bhubaneswar", "Dhanbad", "Tirupati",
  "Palakkad", "Jammu", "Dharwad", "Bhilai", "Goa",
];
const IIM_CAMPUSES = ["Ahmedabad", "Bangalore", "Calcutta", "Lucknow", "Kozhikode", "Indore", "Udaipur", "Shillong"];
const IIIT_CAMPUSES = ["Hyderabad", "Bangalore", "Delhi", "Allahabad"];
const NIT_CAMPUSES = ["Trichy", "Surathkal", "Warangal", "Calicut", "Rourkela", "Kurukshetra", "Allahabad", "Jaipur", "Nagpur"];

const IIT_ALIASES: Record<string, string> = { B: "Bombay", D: "Delhi", M: "Madras", K: "Kanpur", KGP: "Kharagpur", R: "Roorkee", G: "Guwahati", H: "Hyderabad" };

/** Other well-known institutions: canonical name -> regex alternatives. */
const OTHER_SCHOOLS: Record<string, RegExp> = {
  "BITS Pilani": /\bbits\b|birla institute of technology and science/i,
  "ISB": /\bisb\b|indian school of business/i,
  "Delhi Technological University": /\bdtu\b|delhi technological university|delhi college of engineering/i,
  "NSUT": /\bnsut\b|netaji subhas/i,
  "VIT Vellore": /\bvit\b|vellore institute/i,
  "Manipal Institute of Technology": /manipal/i,
  "SRM University": /\bsrm\b/i,
  "Jadavpur University": /jadavpur/i,
  "Anna University": /anna university/i,
  "IISc Bangalore": /\biisc\b|indian institute of science/i,
  "AIIMS Delhi": /\baiims\b/i,
  "NMIMS Mumbai": /nmims|narsee monjee/i,
  "SRCC": /\bsrcc\b|shri ram college of commerce/i,
  "St. Stephen's College": /st\.? stephen/i,
  "Ashoka University": /ashoka university/i,
  "Wilson College, Mumbai": /wilson college/i,
  "HBTI Kanpur": /\bhbti\b|harcourt butler/i,
  "Stanford University": /stanford/i,
  "MIT": /\bmit\b(?!\s*(world|pune|manipal))|massachusetts institute of technology/i,
  "Carnegie Mellon University": /carnegie mellon|\bcmu\b/i,
  "ETH Zurich": /\beth\b zurich|eth zürich/i,
  "Nanyang Technological University": /nanyang|\bntu\b/i,
  "Harvard University": /harvard/i,
  "UC Berkeley": /berkeley/i,
};

export function canonicalSchools(text: string): string[] {
  const found = new Set<string>();
  const t = text.replace(/\s+/g, " ");
  for (const c of IIT_CAMPUSES) {
    const re = new RegExp(`(indian institute of technology[ ,(-]*(\\(\\s*)?${c}|\\biit[ ,-]*(\\(\\s*)?${c})`, "i");
    if (re.test(t)) found.add(c === "Dhanbad" ? "IIT (ISM) Dhanbad" : `IIT ${c}`);
  }
  for (const [a, c] of Object.entries(IIT_ALIASES)) if (new RegExp(`\\biit[- ]?${a}\\b`, "i").test(t)) found.add(`IIT ${c}`);
  for (const c of IIM_CAMPUSES) if (new RegExp(`(indian institute of management[ ,(-]*${c}|\\biim[ ,-]*${c})`, "i").test(t)) found.add(`IIM ${c}`);
  for (const c of IIIT_CAMPUSES) if (new RegExp(`(international institute of information technology[ ,(-]*${c}|\\biiit[ ,-]*${c})`, "i").test(t)) found.add(`IIIT ${c}`);
  for (const c of NIT_CAMPUSES) if (new RegExp(`(national institute of technology[ ,(-]*${c}|\\bnit[ ,-]*${c})`, "i").test(t)) found.add(`NIT ${c}`);
  for (const [name, re] of Object.entries(OTHER_SCHOOLS)) if (re.test(t)) found.add(name);
  return [...found];
}

/** "IIT Bombay" -> "IIT"; used for the weaker "same family of institutes" signal. */
export function schoolFamily(s: string): string | null {
  const m = s.match(/^(IIT|IIM|IIIT|NIT)\b/);
  if (m) return m[1];
  if (/IIT \(ISM\)/.test(s)) return "IIT";
  return null;
}

/** Companies we recognise in CVs. Founders' past employers are added at runtime from the DB. */
export const KNOWN_COMPANIES = [
  "Google", "Microsoft", "Amazon", "Meta", "Facebook", "Apple", "Flipkart", "Myntra", "Swiggy", "Zomato", "Zepto",
  "Razorpay", "CRED", "Paytm", "PhonePe", "Ola", "Uber", "Goldman Sachs", "J.P. Morgan", "JPMorgan", "Morgan Stanley",
  "McKinsey", "Boston Consulting Group", "BCG", "Bain", "Deloitte", "EY", "KPMG", "PwC", "Accenture", "Infosys", "TCS",
  "Wipro", "Adobe", "Salesforce", "Oracle", "IBM", "Intel", "Nvidia", "Qualcomm", "Samsung", "Sony", "Yahoo", "Twitter",
  "LinkedIn", "Atlassian", "Freshworks", "Zoho", "Postman", "BrowserStack", "Meesho", "Groww", "Zerodha", "Dunzo",
  "Unacademy", "Byju's", "InMobi", "ITC", "Hindustan Unilever", "Procter & Gamble", "Schlumberger", "Citi", "Barclays",
  "American Express", "Visa", "Mastercard", "Walmart", "PayU", "Rubrik", "ISRO", "DRDO", "Sprinklr", "Nykaa", "Lenskart",
  "Urban Company", "Rapido", "ShareChat", "Ather Energy", "Juspay", "Media.net", "Tower Research", "Jane Street",
  "Uber", "Airbnb", "Stripe", "OpenAI", "Anthropic",
];

export const SKILL_WORDS = [
  "Python", "Java", "Go", "Golang", "Rust", "C++", "TypeScript", "JavaScript", "React", "React Native", "Next.js", "Node.js",
  "Django", "Flask", "FastAPI", "Spring", "Kotlin", "Swift", "Flutter", "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis",
  "Kafka", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Terraform", "Machine Learning", "Deep Learning", "NLP",
  "Computer Vision", "LLM", "RAG", "PyTorch", "TensorFlow", "Data Science", "Data Engineering", "Spark", "Airflow",
  "Figma", "Product Management", "Product analytics", "Growth", "Marketing", "Sales", "Finance", "Operations",
  "Embedded", "VLSI", "CAD", "MATLAB", "Robotics", "Supply Chain",
];

/** Sector vocabulary: canonical sector -> keywords that signal interest in it. */
export const SECTOR_KEYWORDS: Record<string, string[]> = {
  "AI": ["ai", "artificial intelligence", "machine learning", "ml", "llm", "genai", "deep learning", "nlp", "agents"],
  "Fintech": ["fintech", "payments", "banking", "upi", "lending", "finance", "trading", "investing", "insurance"],
  "Developer tools": ["developer tools", "devtools", "apis", "open source", "infrastructure", "infra"],
  "B2B SaaS": ["saas", "b2b", "enterprise"],
  "Data": ["data", "analytics", "data engineering", "databases"],
  "Quick commerce": ["quick commerce", "q-commerce", "grocery", "delivery"],
  "E-commerce": ["e-commerce", "ecommerce", "marketplace", "retail"],
  "Consumer": ["consumer", "b2c", "social", "content"],
  "Edtech": ["edtech", "education", "learning", "teaching"],
  "Health": ["health", "healthtech", "fitness", "wellness", "medical"],
  "EV": ["ev", "electric vehicle", "mobility", "automotive"],
  "Mobility": ["mobility", "ride-hailing", "transport"],
  "Space tech": ["space", "aerospace", "satellite", "rocket"],
  "Deep tech": ["deep tech", "hardware", "robotics", "semiconductor"],
  "Climate": ["climate", "sustainability", "clean energy", "agritech", "agriculture"],
  "Manufacturing": ["manufacturing", "supply chain"],
  "Media": ["media", "audio", "entertainment", "creator"],
  "HR tech": ["hr", "hiring", "recruiting", "careers"],
  "Conversational AI": ["chatbot", "conversational", "voice"],
};

/** Skills that suggest a fit with a sector (weak signal). */
export const SKILL_SECTOR: Record<string, string[]> = {
  "AI": ["Machine Learning", "Deep Learning", "NLP", "LLM", "RAG", "PyTorch", "TensorFlow", "Computer Vision", "Data Science"],
  "Data": ["Data Engineering", "Spark", "Airflow", "SQL", "Kafka", "Data Science"],
  "Developer tools": ["Go", "Golang", "Rust", "Kubernetes", "Docker", "Node.js", "TypeScript"],
  "Deep tech": ["Embedded", "VLSI", "CAD", "MATLAB", "Robotics"],
  "Space tech": ["Embedded", "CAD", "MATLAB"],
  "Manufacturing": ["CAD", "Supply Chain", "Operations"],
};

export const INDIAN_CITIES = ["Bengaluru", "Bangalore", "Mumbai", "Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida", "Hyderabad", "Chennai", "Pune", "Kolkata", "Ahmedabad", "Jaipur"];
export const canonicalCity = (c: string) => ({ Bangalore: "Bengaluru", Gurgaon: "Gurugram", "New Delhi": "Delhi" } as Record<string, string>)[c] ?? c;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
