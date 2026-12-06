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
  // "Indian Institute of Technology (IIT) Bombay" -> "Indian Institute of Technology Bombay"
  const t = text.replace(/\((IIT|IIM|IIIT|NIT)\)/gi, " ").replace(/\s+/g, " ");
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

/**
 * Sector vocabulary: canonical sector -> keywords that signal interest in it.
 * Only strong, specific phrases: generic words like "data", "learning" or "health" fire on
 * "machine learning", an Education heading or a stray project noun, so they're left out.
 */
export const SECTOR_KEYWORDS: Record<string, string[]> = {
  "AI": ["ai", "artificial intelligence", "machine learning", "ml", "llm", "llms", "genai", "generative ai", "deep learning", "nlp", "ai agents"],
  "Fintech": ["fintech", "payments", "banking", "upi", "lending", "trading", "investing", "insurance", "neobank"],
  "Developer tools": ["developer tools", "devtools", "developer platform", "developer experience", "open source", "open-source"],
  "B2B SaaS": ["saas", "b2b"],
  "Data": ["data engineering", "data platform", "data pipeline", "data pipelines", "data infrastructure", "analytics platform", "big data", "data warehouse"],
  "Quick commerce": ["quick commerce", "q-commerce", "grocery delivery", "10-minute delivery"],
  "E-commerce": ["e-commerce", "ecommerce", "online marketplace", "d2c"],
  "Consumer": ["consumer internet", "consumer apps", "b2c"],
  "Edtech": ["edtech", "ed-tech", "e-learning", "online learning", "test prep"],
  "Health": ["healthtech", "health-tech", "healthcare", "digital health", "medtech"],
  "EV": ["electric vehicle", "electric vehicles", "ev charging"],
  "Mobility": ["mobility", "ride-hailing", "ride hailing"],
  "Space tech": ["space tech", "spacetech", "aerospace", "satellite", "satellites", "rocket", "launch vehicle"],
  "Deep tech": ["deep tech", "deeptech", "hardware", "robotics", "semiconductor", "semiconductors"],
  "Climate": ["climate", "sustainability", "clean energy", "agritech", "agriculture"],
  "Manufacturing": ["manufacturing", "supply chain"],
  "Media": ["media", "audio", "entertainment", "creator economy"],
  "HR tech": ["hr tech", "hrtech", "recruiting", "payroll"],
  "Conversational AI": ["chatbot", "chatbots", "conversational ai", "voice assistant", "voice ai"],
};

/** Computer-science fundamentals: real skills, but neither sectors nor something a founder "shares". */
export const CS_FUNDAMENTALS = [
  "data structures", "algorithms", "data structures and algorithms", "dsa", "oop", "oops", "object oriented programming",
  "object-oriented programming", "system design", "operating systems", "os", "dbms", "computer networks", "networking",
  "computer architecture", "discrete mathematics", "theory of computation", "compiler design",
];

/** Generic category phrases that show up as skills ("Backend Development", "Scalable Systems"). */
export const isGenericSkill = (s: string) => {
  const n = s.toLowerCase().trim();
  return CS_FUNDAMENTALS.includes(n) ||
    /\b(development|systems?|design|architecture|programming|fundamentals|strengths|skills|concepts|principles|methodolog(y|ies)|problem solving|communication|teamwork|leadership)\b/.test(n);
};

/** "Developer tools" -> "developer tools", "AI" stays "AI", "B2B SaaS" stays as is. For use mid-sentence. */
export const sectorPhrase = (s: string) =>
  s.split(" ").map((w) => (/[A-Z].*[A-Z]|\d/.test(w) || /^Indic$/.test(w) ? w : w.toLowerCase())).join(" ");

/** Skills that suggest a fit with a sector (weak signal). */
export const SKILL_SECTOR: Record<string, string[]> = {
  "AI": ["Machine Learning", "Deep Learning", "NLP", "LLM", "RAG", "PyTorch", "TensorFlow", "Computer Vision", "Data Science"],
  "Data": ["Data Engineering", "Spark", "Airflow", "SQL", "Kafka", "Data Science"],
  "Developer tools": ["Go", "Golang", "Rust", "Kubernetes", "Docker", "Node.js", "TypeScript"],
  "Deep tech": ["Embedded", "VLSI", "CAD", "MATLAB", "Robotics"],
  "Space tech": ["Embedded", "CAD", "MATLAB"],
  "Manufacturing": ["CAD", "Supply Chain", "Operations"],
};

export const INDIAN_CITIES = [
  "Bengaluru", "Bangalore", "Mumbai", "Bombay", "Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida", "Greater Noida", "Faridabad",
  "Ghaziabad", "Hyderabad", "Secunderabad", "Chennai", "Madras", "Pune", "Kolkata", "Calcutta", "Ahmedabad", "Gandhinagar", "Surat",
  "Vadodara", "Rajkot", "Jaipur", "Jodhpur", "Udaipur", "Chandigarh", "Mohali", "Panchkula", "Ludhiana", "Amritsar", "Jalandhar",
  "Patiala", "Dehradun", "Shimla", "Jammu", "Srinagar", "Lucknow", "Kanpur", "Noida", "Varanasi", "Prayagraj", "Allahabad", "Agra",
  "Indore", "Bhopal", "Gwalior", "Jabalpur", "Raipur", "Nagpur", "Nashik", "Aurangabad", "Navi Mumbai", "Thane", "Goa", "Panaji",
  "Kochi", "Cochin", "Thiruvananthapuram", "Trivandrum", "Kozhikode", "Calicut", "Coimbatore", "Madurai", "Tiruchirappalli", "Trichy",
  "Mysuru", "Mysore", "Mangaluru", "Mangalore", "Hubli", "Visakhapatnam", "Vizag", "Vijayawada", "Warangal", "Bhubaneswar", "Cuttack",
  "Patna", "Ranchi", "Jamshedpur", "Guwahati", "Shillong", "Siliguri",
];
const CITY_ALIASES: Record<string, string> = {
  Bangalore: "Bengaluru", Bombay: "Mumbai", Gurgaon: "Gurugram", "New Delhi": "Delhi", Madras: "Chennai", Calcutta: "Kolkata",
  Cochin: "Kochi", Trivandrum: "Thiruvananthapuram", Calicut: "Kozhikode", Trichy: "Tiruchirappalli", Mysore: "Mysuru",
  Mangalore: "Mangaluru", Vizag: "Visakhapatnam", Allahabad: "Prayagraj",
};
export const canonicalCity = (c: string) => CITY_ALIASES[c] ?? c;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Different spellings of the same employer, keyed by norm(). The value is the name the data uses. */
const COMPANY_ALIASES: Record<string, string> = {
  "bcg": "Boston Consulting Group", "the boston consulting group": "Boston Consulting Group",
  "jpmorgan": "J.P. Morgan", "jp morgan": "J.P. Morgan", "j p morgan": "J.P. Morgan", "jpmorgan chase": "J.P. Morgan",
  "facebook": "Meta", "meta platforms": "Meta",
  "uidai aadhaar": "UIDAI", "aadhaar": "UIDAI",
  "nomura international": "Nomura",
  "citibank": "Citi", "citigroup": "Citi",
  "msr": "Microsoft Research",
  "ather": "Ather Energy",
};
export const canonicalCompany = (c: string) => COMPANY_ALIASES[norm(c)] ?? c.trim();

/** Words that mark a line as a job title rather than a person's name. */
export const ROLE_WORDS = /\b(intern|internship|engineer|engineering|developer|analyst|manager|associate|lead|founder|co-founder|consultant|designer|scientist|researcher|architect|specialist|executive|officer|head|director|student|graduate|trainee|fellow|sde|programmer|administrator)\b/i;
/** Words that mark a line as an organisation (or a CV heading) rather than a person's name. */
const NOT_A_NAME = /\b(labs?|remote|hybrid|pvt|private|ltd|limited|inc|llc|llp|technologies|solutions|university|college|institute|school|corp|corporation|company|services|summary|profile|skills|experience|education|projects|certifications?|achievements|objective|resume|curriculum|vitae)\b/i;

/** True when a "name" is obviously something else: a company, a heading or a job title. */
export const isSuspiciousName = (name: string) => !name.trim() || /\d|@|\|/.test(name) || NOT_A_NAME.test(name) || ROLE_WORDS.test(name);

export const titleCase = (s: string) =>
  s.trim().split(/\s+/).map((w) => w.split(/([-'])/).map((p) => (p.length > 1 || /[a-z]/i.test(p) ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : p)).join("")).join(" ");

const article = (s: string) => (/^[aeiou]/i.test(s) && !/^(uni|use|one)/i.test(s) ? "an" : "a");

/** Keep acronyms (AI, SDE) and capitalised brand-like words; lower-case everything else. */
const lowerWords = (s: string) => s.split(/\s+/).map((w) => (/[A-Z].*[A-Z]|\d/.test(w) ? w : w.toLowerCase())).join(" ");

/**
 * Turns whatever is in the headline field into something that completes "I'm <name>, …".
 * A pipe-separated title ("Software Engineer | Backend Developer") becomes "a software engineer".
 */
export function cleanHeadline(h: string): string {
  let s = (h ?? "").replace(/^\s*(I am|I'm)\s+/i, "").trim().replace(/[.\s]+$/, "");
  if (!s) return "";
  if (/\|/.test(s)) s = s.split("|")[0].trim();
  if (!/^(a|an|the)\s/i.test(s)) {
    const phrase = ROLE_WORDS.test(s) ? lowerWords(s) : s;
    s = `${article(phrase)} ${phrase}`;
  }
  return s;
}
