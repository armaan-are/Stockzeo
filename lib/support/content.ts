export type SupportSection = {
  title: string;
  id: string;
  lead?: string[];
  paragraphs?: string[];
  bullets?: string[];
  code?: string;
};

export type SupportDocument = {
  path: string;
  title: string;
  description: string;
  category?: string;
  intro: string[];
  sections: SupportSection[];
};

export type SupportGroup = {
  label: string;
  items: SupportDocument[];
};

const documents: SupportDocument[] = [
  {
    path: "",
    title: "Stockzeo Support Home",
    description: "Help, operations, and safety docs for Stockzeo.",
    intro: [
      "Welcome to the Stockzeo support center. These docs cover account setup, paper trading, portfolio tracking, challenges, achievements, security, troubleshooting, admin operations, and deployment.",
      "Start with Getting Started, then use the sidebar to find the workflow you need.",
    ],
    sections: [],
  },
  {
    path: "getting-started",
    title: "Getting Started",
    description: "Learn what Stockzeo paper trading includes and what it does not do.",
    intro: [
      "Stockzeo is a paper-trading app. It lets you practice stock research, order entry, portfolio review, challenges, and achievements without connecting a brokerage or moving real money.",
    ],
    sections: [
      {
        title: "What you can do",
        id: "what-you-can-do",
        bullets: [
          "Create an account and receive a virtual starter balance.",
          "Search stocks by ticker or company name.",
          "Place market-only paper buy and sell orders.",
          "Track cash, holdings, realized gains, unrealized gains, and transaction history.",
          "Join challenges with separate bankrolls.",
          "Unlock achievements as you use the app.",
        ],
      },
      {
        title: "What Stockzeo is not",
        id: "what-stockzeo-is-not",
        paragraphs: [
          "Stockzeo is not a brokerage, bank, investment adviser, or recommendation engine. Market data may be delayed, cached, provider-limited, or unavailable. Nothing in Stockzeo is investment advice.",
        ],
      },
    ],
  },
  {
    path: "account/create-account",
    category: "Account",
    title: "Creating an Account",
    description: "Create a Stockzeo account and receive a starter paper portfolio.",
    intro: ["Create an account from the Stockzeo homepage with email and password, Google, or Apple."],
    sections: [
      {
        title: "Email signup",
        id: "email-signup",
        paragraphs: [
          "Enter your first name, last name, email, age, and a password that meets the displayed requirements. After signup, Stockzeo creates your profile, portfolio, and first portfolio history point.",
        ],
      },
      {
        title: "Starter portfolio",
        id: "starter-portfolio",
        paragraphs: [
          "New users receive a default virtual cash balance of $100,000. This is paper money only and cannot be withdrawn as real cash.",
        ],
      },
      {
        title: "If setup fails",
        id: "if-setup-fails",
        paragraphs: [
          "If your account exists but dashboard data is missing, contact support. The app expects profile, portfolio, and portfolio history rows scoped to your Supabase Auth user id.",
        ],
      },
    ],
  },
  {
    path: "account/password-reset",
    category: "Account",
    title: "Password Reset",
    description: "Reset a forgotten password or change it from a trusted device.",
    intro: ["Use password reset when you forget your password or want to change it from a trusted device."],
    sections: [
      {
        title: "Reset from login",
        id: "reset-from-login",
        paragraphs: [
          "Open the reset password flow, enter your account email, and follow the secure link sent to your inbox.",
        ],
      },
      {
        title: "Reset from settings",
        id: "reset-from-settings",
        paragraphs: [
          "Signed-in users can send a reset link from Account Settings. The link returns to Stockzeo and opens the reset password form.",
        ],
      },
      {
        title: "Security notes",
        id: "security-notes",
        paragraphs: [
          "Reset links expire. If a link fails, request a new one. Stockzeo never stores or displays your password.",
        ],
      },
    ],
  },
  {
    path: "account/oauth",
    category: "Account",
    title: "Google and Apple Sign-In",
    description: "How social sign-in works through Supabase Auth.",
    intro: ["Stockzeo supports Google and Apple OAuth through Supabase Auth."],
    sections: [
      {
        title: "Expected behavior",
        id: "expected-behavior",
        paragraphs: [
          "Choose Google or Apple on the homepage. Supabase redirects you to the provider, then returns you to /auth/callback. Stockzeo exchanges the code for a session and creates missing app rows.",
        ],
      },
      {
        title: "Deployment checklist",
        id: "deployment-checklist",
        bullets: [
          "Enable Google and Apple providers in Supabase.",
          "Add the production site URL to the Supabase redirect allowlist.",
          "Add /auth/callback as a redirect URI for both providers.",
          "Set NEXT_PUBLIC_SITE_URL in production.",
        ],
      },
      {
        title: "Common issues",
        id: "common-issues",
        paragraphs: [
          "If OAuth returns to the homepage with an error, check provider credentials, redirect URLs, and Supabase Auth logs.",
        ],
      },
    ],
  },
  {
    path: "account/settings",
    category: "Account",
    title: "Account Settings",
    description: "Manage account details, login security, and activity metadata.",
    intro: ["Account Settings manages personal details, email, password, and account activity metadata."],
    sections: [
      {
        title: "Personal details",
        id: "personal-details",
        paragraphs: [
          "You can update your first name, last name, and age. Role is not displayed to normal users because authorization is handled separately.",
        ],
      },
      {
        title: "Login and security",
        id: "login-and-security",
        paragraphs: [
          "You can update your email, update your password, or send a password reset email. Email changes may require inbox confirmation.",
        ],
      },
      {
        title: "Activity",
        id: "activity",
        paragraphs: [
          "Settings shows high-level account activity, such as holdings, trades, account creation date, and last sign-in time.",
        ],
      },
    ],
  },
  {
    path: "trading/dashboard",
    category: "Trading",
    title: "Dashboard",
    description: "Understand the main authenticated portfolio view.",
    intro: ["The dashboard is the main authenticated view."],
    sections: [
      {
        title: "Main cards",
        id: "main-cards",
        bullets: [
          "Securities balance: current value of held stocks.",
          "Cash balance: available virtual cash.",
          "Total account: cash plus securities.",
          "My Performance: portfolio history and current marked account value.",
          "Holdings preview: top current positions.",
          "Recent activity: latest paper trades.",
          "Achievements: quick account progress.",
        ],
      },
      {
        title: "Chart behavior",
        id: "chart-behavior",
        paragraphs: [
          "The performance graph uses database-backed portfolio history plus the latest current value. It may be sparse early in an account's life.",
        ],
      },
    ],
  },
  {
    path: "trading/portfolio-holdings",
    category: "Trading",
    title: "Portfolio and Holdings",
    description: "How Stockzeo tracks positions, performance, and account history.",
    intro: [
      "The portfolio system tracks cash, securities value, realized gains, unrealized gains, holdings, and transaction history.",
    ],
    sections: [
      {
        title: "Holdings",
        id: "holdings",
        paragraphs: [
          "Each holding stores symbol, company name, quantity, average cost, current price, and daily change percent.",
        ],
      },
      {
        title: "Gains and losses",
        id: "gains-and-losses",
        paragraphs: [
          "Unrealized gain/loss is based on current price compared with average cost. Realized gain/loss updates when shares are sold.",
        ],
      },
      {
        title: "History",
        id: "history",
        paragraphs: [
          "Portfolio snapshots are written after setup and after trading changes so the account chart can remain database-backed over time.",
        ],
      },
    ],
  },
  {
    path: "trading/buy-sell",
    category: "Trading",
    title: "Buying and Selling Stocks",
    description: "Stockzeo MVP supports market-only paper orders.",
    intro: ["Stockzeo MVP supports market-only paper orders."],
    sections: [
      {
        title: "Buying",
        id: "buying",
        paragraphs: [
          "When you submit a buy, the server fetches the current quote, calculates the order amount, validates available cash, updates holdings, inserts a trade, updates the portfolio, and writes a history snapshot.",
        ],
      },
      {
        title: "Selling",
        id: "selling",
        paragraphs: [
          "When you submit a sell, the server validates share ownership before reducing or closing the holding. Profitable sales may unlock achievements.",
        ],
      },
      {
        title: "What the frontend cannot decide",
        id: "what-the-frontend-cannot-decide",
        paragraphs: [
          "The frontend does not decide execution price. Submitted prices are ignored because the backend fetches its own quote.",
        ],
      },
    ],
  },
  {
    path: "trading/market-data",
    category: "Trading",
    title: "Market Data and Delays",
    description: "Market data availability, caching, and quote execution rules.",
    intro: ["Stockzeo uses external market data providers for quotes, profiles, charts, search, and news."],
    sections: [
      {
        title: "Data can be delayed",
        id: "data-can-be-delayed",
        paragraphs: [
          "Quotes, company profiles, charts, search results, and news are sourced from external market-data providers and may be delayed, cached, stale, incomplete, provider-limited, or unavailable. StockZeo is for education and paper trading only, and its data should not be relied on for live execution decisions.",
        ],
      },
      {
        title: "Caching",
        id: "caching",
        paragraphs: [
          "Quotes use short-lived caching. Company profiles and news use longer cache windows to reduce provider pressure and improve page speed.",
        ],
      },
      {
        title: "If a quote is unavailable",
        id: "if-a-quote-is-unavailable",
        paragraphs: [
          "Trading is blocked when the backend cannot obtain a valid current price. Provider plan limits and outages can affect historical candles, profiles, search, quotes, or news.",
        ],
      },
    ],
  },
  {
    path: "growth/challenges",
    category: "Growth",
    title: "Challenges",
    description: "Use separate paper-trading bankrolls for focused challenges.",
    intro: ["Challenges are separate paper-trading bankrolls."],
    sections: [
      {
        title: "Why challenges exist",
        id: "why-challenges-exist",
        paragraphs: [
          "A challenge lets you practice with a smaller cash pool and a focused scoreboard without changing your main portfolio.",
        ],
      },
      {
        title: "Separate records",
        id: "separate-records",
        paragraphs: [
          "Challenge accounts use separate cash, holdings, trades, and leaderboards. Enter challenge mode from a challenge page before placing trades against that bankroll.",
        ],
      },
      {
        title: "Leaving a challenge",
        id: "leaving-a-challenge",
        paragraphs: [
          "Leaving removes your challenge account and related challenge data, subject to current product rules.",
        ],
      },
    ],
  },
  {
    path: "growth/achievements",
    category: "Growth",
    title: "Achievements",
    description: "Milestones awarded as you use Stockzeo.",
    intro: ["Achievements mark useful milestones in your Stockzeo account."],
    sections: [
      {
        title: "Examples",
        id: "examples",
        bullets: [
          "Account Opened",
          "First Trade",
          "Green Ledger",
          "Challenge Accepted",
          "Challenge Trader",
          "Above Water",
        ],
      },
      {
        title: "How they unlock",
        id: "how-they-unlock",
        paragraphs: [
          "Achievements are awarded by backend logic after qualifying actions. They are stored in user_achievements and scoped to your auth user id.",
        ],
      },
    ],
  },
  {
    path: "trust/privacy-policy",
    category: "Trust",
    title: "Privacy Policy",
    description: "How StockZeo collects, uses, shares, and protects personal information.",
    intro: [
      "Effective date: May 27, 2026.",
      "This Privacy Policy explains how StockZeo collects, uses, stores, and shares information when you use the StockZeo web application and support center. StockZeo is an educational paper-trading application, not a brokerage or bank.",
    ],
    sections: [
      {
        title: "Information we collect",
        id: "information-we-collect",
        bullets: [
          "Account information: your first name, last name, email address, age, authentication user identifier, account creation information, and onboarding status.",
          "Authentication information: sign-in session data handled through Supabase Auth and, if you choose them, Google or Apple sign-in information returned through Supabase Auth. StockZeo does not store or display your plaintext password.",
          "Paper-trading activity: virtual cash balances, portfolio history, holdings, paper trades, performance calculations, and achievements.",
          "Community and challenge activity: friend requests and statuses, challenge participation, challenge positions and trades, challenge progress, rankings, and achievement completions.",
          "Campus features: an eligible school email address, its school domain, campus membership, and verification-request records when you use campus competitions or verify a secondary school email.",
          "Technical information: Supabase authentication cookies, request information used for security and abuse prevention, and onboarding progress saved in your browser local storage.",
          "Support information: information you choose to provide when contacting support, such as your email, device, page, error message, and approximate issue time.",
        ],
      },
      {
        title: "How we use information",
        id: "how-we-use-information",
        bullets: [
          "Create and authenticate your account and maintain your signed-in session.",
          "Create your virtual starter portfolio, execute paper trades, calculate holdings and performance, and display your trade history.",
          "Operate friendships, achievements, challenges, campus membership verification, and eligible challenge rankings.",
          "Fetch and cache market quotes, historical pricing, company information, and news used in the educational experience.",
          "Secure the service, apply rate limits, investigate errors, prevent abuse, and administer the application.",
          "Respond to support requests and communicate about verification or account issues.",
        ],
      },
      {
        title: "Service providers and sharing",
        id: "service-providers-and-sharing",
        lead: [
          "StockZeo does not sell personal information. Information is shared only as needed to operate the application, provide features you request, comply with law, or protect the service and its users.",
        ],
        bullets: [
          "Supabase provides authentication and database infrastructure. Your account identifier and application records are stored there.",
          "Google or Apple receives and processes sign-in activity only when you choose the applicable sign-in option, subject to that provider's policies.",
          "Finnhub and Yahoo Finance endpoints provide market data. StockZeo sends stock symbols or search terms needed to retrieve market information; it does not intentionally send your StockZeo profile or trading history with those market-data requests.",
          "Resend is used to send a verification link when you request verification of a school email for campus features.",
          "Administrators may review account, portfolio, challenge, campus, market-health, or audit information as needed to operate and secure StockZeo.",
        ],
      },
      {
        title: "Visibility in community features",
        id: "visibility-in-community-features",
        paragraphs: [
          "Friend search may let signed-in users find other StockZeo users by name or email in order to send a friend request. Challenges and campus competitions can display ranking and simulated performance information to participants eligible for those features. Do not use a school email for campus features unless you are authorized to access that inbox.",
        ],
      },
      {
        title: "Storage, retention, and deletion",
        id: "storage-retention-and-deletion",
        paragraphs: [
          "StockZeo keeps account and paper-trading records for as long as your account is maintained and as reasonably necessary to operate, secure, troubleshoot, and document the service. Market-data cache records are stored for application performance and are not intended to identify individual users. Verification links expire, although related verification and membership records may be kept for security and feature administration.",
          "There is currently no self-service account deletion control in the application. To request access to, correction of, or deletion of your personal information or account, use Contact Support in this support center. Requests may require identity verification, and some information may be retained where reasonably necessary for security, legal obligations, or dispute resolution.",
        ],
      },
      {
        title: "Security and your choices",
        id: "security-and-your-choices",
        paragraphs: [
          "StockZeo uses Supabase Auth, row-level security for user-owned database records, server-side paper-trade validation, same-origin protection on mutation routes, and rate limiting. No method of transmission or storage is guaranteed to be completely secure.",
          "You can choose not to use Google or Apple sign-in, friendships, campus verification, or challenges. You may update available profile and security settings in the application. Do not send passwords, API keys, access tokens, or private credentials in a support request.",
        ],
      },
      {
        title: "Children, changes, and contact",
        id: "children-changes-and-contact",
        paragraphs: [
          "StockZeo is not intended for children under 13, and users under 13 must not create an account or provide personal information through the service.",
          "We may update this policy as the product changes. A revised policy will be posted here with an updated effective date. For privacy requests or questions, use the Contact Support page in this support center.",
        ],
      },
    ],
  },
  {
    path: "trust/terms-of-use",
    category: "Trust",
    title: "Terms of Use",
    description: "Rules and conditions for using StockZeo's educational paper-trading application.",
    intro: [
      "Effective date: May 27, 2026.",
      "These Terms of Use govern your access to and use of StockZeo. By creating an account, signing in, or using StockZeo, you agree to these Terms and the Privacy Policy.",
    ],
    sections: [
      {
        title: "Eligibility and accounts",
        id: "eligibility-and-accounts",
        lead: [
          "You must be at least 13 years old to use StockZeo. If you are not legally able to agree to these Terms on your own, you may use StockZeo only with authorization from a parent or legal guardian where required.",
        ],
        bullets: [
          "Provide accurate account and age information and keep your sign-in credentials secure.",
          "Use only your own account and notify support if you believe your account has been accessed without authorization.",
          "Use a school email address for campus features only when you are authorized to access that email account.",
        ],
      },
      {
        title: "Paper trading only",
        id: "paper-trading-only",
        paragraphs: [
          "StockZeo is a simulation and educational product. It does not open or connect to a brokerage account, accept deposits, hold funds or securities, transmit live orders, or provide withdrawals. All cash balances, trades, portfolios, returns, awards, rankings, and challenge results in StockZeo are virtual and have no monetary value.",
          "Nothing in StockZeo is investment, legal, tax, or financial advice, a recommendation to buy or sell any security, or a promise of future performance. Paper-trading performance does not predict real-world results.",
        ],
      },
      {
        title: "Market data and simulated execution",
        id: "market-data-and-simulated-execution",
        paragraphs: [
          "StockZeo obtains quotes, charts, profiles, search results, and news from external providers such as Finnhub and Yahoo Finance. Data may be delayed, cached, inaccurate, incomplete, unavailable, or subject to provider limits.",
          "For simulated market orders, StockZeo's server obtains a price when processing the order. A displayed price may differ from the simulated execution price, and a paper order may be rejected when no valid market price is available.",
        ],
      },
      {
        title: "Friends, challenges, and campus competitions",
        id: "friends-challenges-and-campus-competitions",
        paragraphs: [
          "StockZeo may allow you to connect with other users, participate in challenges, unlock achievements, and join eligible campus competitions. These features are for educational engagement only. Challenge bankrolls are separate virtual balances and rankings do not represent financial results or prizes unless StockZeo separately publishes written rules stating otherwise.",
          "Campus features may require verification of an eligible school email and are limited to authorized users of that email address. You must not impersonate another person, misrepresent school affiliation, manipulate rankings, or interfere with another user's participation.",
        ],
      },
      {
        title: "Acceptable use",
        id: "acceptable-use",
        lead: ["You agree not to:"],
        bullets: [
          "Access another user's account or attempt to bypass authentication, authorization, row-level security, rate limits, or other safeguards.",
          "Submit malicious code, automate abusive requests, scrape or overload the service, or disrupt StockZeo or its providers.",
          "Use StockZeo for unlawful, misleading, fraudulent, harassing, or infringing activity.",
          "Use market data or application content in violation of applicable third-party rights or provider terms.",
        ],
      },
      {
        title: "Availability and account action",
        id: "availability-and-account-action",
        paragraphs: [
          "StockZeo may add, change, suspend, or remove features, content, virtual balances, challenges, rankings, or access to the service. Market data and third-party sign-in or email-delivery services may be unavailable without notice.",
          "StockZeo may restrict or terminate access, remove simulated activity, or disqualify challenge participation when reasonably necessary to enforce these Terms, protect users or the service, address misuse, or comply with law.",
        ],
      },
      {
        title: "Intellectual property",
        id: "intellectual-property",
        paragraphs: [
          "StockZeo and its application design, text, branding, software, and original content are protected by applicable intellectual-property laws. Subject to these Terms, you receive a limited, personal, non-exclusive, non-transferable right to use the service for its intended educational purpose. Third-party market data and provider materials remain subject to their respective owners' rights and terms.",
        ],
      },
      {
        title: "Disclaimers and limitation of liability",
        id: "disclaimers-and-limitation-of-liability",
        paragraphs: [
          "To the fullest extent permitted by applicable law, StockZeo is provided on an as-is and as-available basis without warranties of uninterrupted availability, accuracy, fitness for a particular purpose, or non-infringement. You are responsible for decisions you make outside the simulation.",
          "To the fullest extent permitted by applicable law, StockZeo and its operator will not be liable for indirect, incidental, special, consequential, exemplary, or punitive damages, loss of data, loss of opportunity, or losses arising from reliance on market data or simulated results. Nothing in these Terms limits liability that cannot lawfully be limited.",
        ],
      },
      {
        title: "Privacy, changes, and contact",
        id: "privacy-changes-and-contact",
        paragraphs: [
          "The Privacy Policy explains how information is handled in connection with StockZeo. We may revise these Terms as the product changes; updated Terms will be posted here with a revised effective date. Continued use after updated Terms are posted means you accept the revised Terms to the extent permitted by law.",
          "For questions, account concerns, or requests relating to these Terms, use the Contact Support page in this support center.",
        ],
      },
    ],
  },
  {
    path: "trust/privacy-security",
    category: "Trust",
    title: "Privacy and Security",
    description: "Stockzeo identity ownership and row-level security model.",
    intro: [
      "Stockzeo uses Supabase Auth as the identity source and PostgreSQL row-level security for user-owned app rows.",
    ],
    sections: [
      {
        title: "Security model",
        id: "security-model",
        bullets: [
          "App tables use auth.users.id for ownership.",
          "RLS policies restrict users to their own rows.",
          "Trading logic runs on the server.",
          "Same-origin checks protect mutation routes.",
          "Rate limits reduce abusive traffic.",
        ],
      },
      {
        title: "Personal data",
        id: "personal-data",
        paragraphs: [
          "Profile rows store basic account details such as email, first name, last name, and age. Do not store sensitive financial information in Stockzeo.",
        ],
      },
    ],
  },
  {
    path: "trust/troubleshooting",
    category: "Trust",
    title: "Troubleshooting",
    description: "Common account, trading, and market data troubleshooting paths.",
    intro: [],
    sections: [
      {
        title: "I cannot sign in",
        id: "i-cannot-sign-in",
        paragraphs: [
          "Check your email/password, request a password reset, or try your OAuth provider again. If OAuth fails, provider redirect URLs may need deployment configuration.",
        ],
      },
      {
        title: "My dashboard says setup is needed",
        id: "my-dashboard-says-setup-is-needed",
        paragraphs: [
          "The Supabase SQL may not be fully applied. Run the MVP SQL script and confirm RLS policies exist.",
        ],
      },
      {
        title: "A trade failed",
        id: "a-trade-failed",
        paragraphs: [
          "Common causes include invalid symbol, unavailable market price, insufficient cash, insufficient shares, or rate limiting.",
        ],
      },
      {
        title: "News or search is empty",
        id: "news-or-search-is-empty",
        paragraphs: ["Market providers may be unavailable, rate limited, or missing API keys."],
      },
    ],
  },
  {
    path: "trust/faq",
    category: "Trust",
    title: "FAQ",
    description: "Frequently asked questions about Stockzeo paper trading.",
    intro: [],
    sections: [
      {
        title: "Is Stockzeo real trading?",
        id: "is-stockzeo-real-trading",
        paragraphs: ["No. Stockzeo is paper trading only."],
      },
      {
        title: "Can I withdraw the starter cash?",
        id: "can-i-withdraw-the-starter-cash",
        paragraphs: ["No. Starter cash is virtual."],
      },
      {
        title: "Are prices live?",
        id: "are-prices-live",
        paragraphs: ["Prices may be real-time or delayed depending on provider availability and caching."],
      },
      {
        title: "Does Stockzeo give advice?",
        id: "does-stockzeo-give-advice",
        paragraphs: ["No. Stockzeo is educational software and does not provide investment advice."],
      },
      {
        title: "Will there be a mobile app?",
        id: "will-there-be-a-mobile-app",
        paragraphs: [
          "The MVP is built with future React Native portability in mind, but native mobile is not part of the current release.",
        ],
      },
    ],
  },
  {
    path: "trust/contact-support",
    category: "Trust",
    title: "Contact Support",
    description: "The information to provide when reporting an issue.",
    intro: ["For MVP support, include the following in your message:"],
    sections: [
      {
        title: "Information to include",
        id: "information-to-include",
        bullets: [
          "Account email",
          "Browser and device",
          "Page or action that failed",
          "Exact error text",
          "Approximate time of issue",
          "Whether the issue happened after signup, OAuth, trading, challenge activity, or settings changes",
          "For privacy requests, specify whether you are requesting access, correction, or deletion of account information",
        ],
        paragraphs: ["Do not send passwords, API keys, Supabase tokens, or private provider credentials."],
      },
    ],
  },
  {
    path: "operations/admin",
    category: "Operations",
    title: "Admin and Operations",
    description: "Technical administration access, capabilities, and security.",
    intro: ["The admin console is intentionally technical and separate from the normal app feel."],
    sections: [
      {
        title: "Access",
        id: "access",
        paragraphs: [
          "Admin access is controlled by the admin_roles table. For MVP, aa220759@icloud.com is seeded as an admin by the SQL script.",
        ],
      },
      {
        title: "Console capabilities",
        id: "console-capabilities",
        bullets: [
          "Review users, portfolios, holdings, trades, challenges, achievements, challenge trades, and audit logs.",
          "Inspect market API health.",
          "Prepare CRUD operations for achievements and challenge definitions.",
        ],
      },
      {
        title: "Safety",
        id: "safety",
        paragraphs: [
          "Admin checks happen server-side. Normal profile role text is not trusted for admin authorization.",
        ],
      },
    ],
  },
  {
    path: "operations/deployment",
    category: "Operations",
    title: "Deployment Checklist",
    description: "Configuration and build checks for deploying Stockzeo.",
    intro: [],
    sections: [
      {
        title: "Main app",
        id: "main-app",
        bullets: [
          "Run the MVP Supabase SQL script.",
          "Set NEXT_PUBLIC_SUPABASE_URL.",
          "Set NEXT_PUBLIC_SUPABASE_ANON_KEY.",
          "Set FINNHUB_API_KEY.",
          "Set NEXT_PUBLIC_SITE_URL.",
          "Configure Google and Apple OAuth redirect URLs.",
          "Run npm run lint.",
          "Run npm run build.",
        ],
      },
      {
        title: "Support docs",
        id: "support-docs",
        paragraphs: [
          "Support content is served by the main Next.js app under /support. No separate documentation deployment or support-docs server is required.",
        ],
      },
    ],
  },
];

export const supportGroups: SupportGroup[] = [
  { label: "Account", items: documents.filter((document) => document.category === "Account") },
  { label: "Trading", items: documents.filter((document) => document.category === "Trading") },
  { label: "Growth", items: documents.filter((document) => document.category === "Growth") },
  { label: "Trust", items: documents.filter((document) => document.category === "Trust") },
  { label: "Operations", items: documents.filter((document) => document.category === "Operations") },
];

export const supportDocuments = documents;

export function getSupportDocument(path: string) {
  return documents.find((document) => document.path === path);
}
