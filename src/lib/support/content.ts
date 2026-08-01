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
    title: "StockZeo Support Docs",
    description: "Help and safety docs for StockZeo.",
    intro: [
      "Welcome to StockZeo Support Docs. These guides explain how to create an account, explore stocks, place paper trades, track a portfolio, use friends and challenges, manage settings, and understand important safety terms.",
      "StockZeo is an educational paper-trading app. It does not connect to a brokerage, move real money, or provide investment advice.",
    ],
    sections: [
      {
        title: "Popular starting points",
        id: "popular-starting-points",
        bullets: [
          "Create an account and complete the product tour.",
          "Use the dashboard to review cash, holdings, performance, achievements, and recent activity.",
          "Search for a stock, read its chart and company details, then place a simulated market order.",
          "Add friends, join challenges, and verify a campus email when you want private campus leaderboards.",
          "Review the Privacy Policy, Terms of Use, and market-data disclaimer before relying on any simulated result.",
        ],
      },
    ],
  },
  {
    path: "getting-started",
    title: "Getting Started",
    description: "Learn what StockZeo paper trading includes and what it does not do.",
    intro: [
      "StockZeo lets you practice stock research, simulated order entry, portfolio review, challenges, and achievements without using real money.",
    ],
    sections: [
      {
        title: "What you can do",
        id: "what-you-can-do",
        bullets: [
          "Create an account and receive a virtual starter balance.",
          "Search stocks by ticker or company name.",
          "Review price charts, company details, market movers, and news.",
          "Place market-only paper buy and sell orders using dollars or shares.",
          "Track cash, holdings, realized gains, unrealized gains, and trade history.",
          "Add virtual cash for more paper buying power.",
          "Sell part or all of a simulated position.",
          "Add friends, compare activity, join challenges, verify campus access, and unlock achievements.",
        ],
      },
      {
        title: "What StockZeo is not",
        id: "what-stockzeo-is-not",
        paragraphs: [
          "StockZeo is not a brokerage, bank, investment adviser, exchange, or recommendation engine. Market data may be delayed, cached, provider-limited, inaccurate, or unavailable. Nothing in StockZeo is investment, legal, tax, or financial advice.",
        ],
      },
    ],
  },
  {
    path: "account/create-account",
    category: "Account",
    title: "Creating an Account",
    description: "Create a StockZeo account and receive a starter paper portfolio.",
    intro: ["Create an account from the StockZeo homepage with email and password or Google."],
    sections: [
      {
        title: "Email signup",
        id: "email-signup",
        paragraphs: [
          "Enter your first name, last name, email, age, and a password that meets the displayed requirements. After signup, StockZeo prepares your profile, starter paper portfolio, and initial account history.",
        ],
      },
      {
        title: "Social sign-in",
        id: "social-sign-in",
        paragraphs: [
          "If you choose Google, follow Google's prompts. When sign-in finishes, StockZeo returns you to the app and prepares any missing account basics.",
        ],
      },
      {
        title: "Starter portfolio",
        id: "starter-portfolio",
        paragraphs: [
          "New users receive a default virtual cash balance of $1,000. This is paper money only. It cannot be deposited, withdrawn, transferred, redeemed, or exchanged for real cash or securities.",
        ],
      },
      {
        title: "Minimum age",
        id: "minimum-age",
        paragraphs: [
          "You must be at least 13 years old to create an account. If you are not legally able to agree to the Terms of Use on your own, use StockZeo only with any required parent or guardian authorization.",
        ],
      },
    ],
  },
  {
    path: "account/product-tour",
    category: "Account",
    title: "Product Tour",
    description: "Use the guided tour to learn the main StockZeo workflow.",
    intro: ["The product tour introduces the main actions in StockZeo and can be reopened from Account Settings."],
    sections: [
      {
        title: "What the tour covers",
        id: "what-the-tour-covers",
        bullets: [
          "How the dashboard summarizes your paper account.",
          "How to add virtual cash.",
          "How to search for stocks and place simulated buy orders.",
          "How to read performance and holdings.",
          "How simulated selling works.",
          "How friends and challenges fit into the experience.",
        ],
      },
      {
        title: "Starter balance choice",
        id: "starter-balance-choice",
        paragraphs: [
          "During onboarding, you may be asked to confirm a virtual starting cash amount. This affects paper buying power only and has no real-world value.",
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
          "Signed-in users can send a reset link from Account Settings. The link returns to StockZeo and opens the reset password form.",
        ],
      },
      {
        title: "Security notes",
        id: "security-notes",
        paragraphs: [
          "Reset links expire after 30 minutes or after one successful password change. If a link fails, request a new one. StockZeo never stores or displays your plaintext password.",
        ],
      },
    ],
  },
  {
    path: "account/social-sign-in",
    category: "Account",
    title: "Google Sign-In",
    description: "How optional social sign-in works.",
    intro: ["StockZeo can let you sign in with Google when that option is available on the sign-in screen."],
    sections: [
      {
        title: "Expected behavior",
        id: "expected-behavior",
        paragraphs: [
          "Choose Google, complete Google's sign-in flow, and return to StockZeo. If it is your first time using Google with StockZeo, the app prepares your account basics before showing your signed-in experience.",
        ],
      },
      {
        title: "If sign-in fails",
        id: "if-sign-in-fails",
        paragraphs: [
          "Try again in the same browser, check that you completed the provider prompt, or use email and password. If the issue continues, contact support with the provider you chose and the approximate time of the attempt.",
        ],
      },
    ],
  },
  {
    path: "account/settings",
    category: "Account",
    title: "Account Settings",
    description: "Manage account details, login security, campus access, product tour, and deletion.",
    intro: ["Account Settings is where you manage personal details, login security, campus access, the product tour, and account deletion."],
    sections: [
      {
        title: "Personal details",
        id: "personal-details",
        paragraphs: [
          "You can update your first name, last name, and age. These details help identify your account in StockZeo features such as friend search and support.",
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
        title: "Campus arena",
        id: "campus-arena",
        paragraphs: [
          "You can verify a school email from Settings to unlock eligible campus leaderboards and private campus competitions. If you later verify a different school email, your campus access may switch to the new school.",
        ],
      },
      {
        title: "Account activity",
        id: "account-activity",
        paragraphs: [
          "Settings shows high-level account activity, including account creation date, last sign-in, login methods, holdings count, and trade count.",
        ],
      },
      {
        title: "Delete account",
        id: "delete-account",
        paragraphs: [
          "The Delete account action permanently removes your StockZeo sign-in account and user-scoped app data, including profile, portfolio, trades, campus access, achievements, and related records. This cannot be undone.",
        ],
      },
    ],
  },
  {
    path: "trading/dashboard",
    category: "Trading",
    title: "Dashboard",
    description: "Understand the main portfolio view.",
    intro: ["The dashboard is the main signed-in view for your paper portfolio."],
    sections: [
      {
        title: "Main cards",
        id: "main-cards",
        bullets: [
          "Securities balance: current simulated value of held stocks.",
          "Cash balance: available virtual cash.",
          "Total account: cash plus securities.",
          "My Performance: account value history and current marked value.",
          "Holdings preview: current positions.",
          "Recent activity: latest paper trades.",
          "Achievements: quick progress toward milestones.",
          "Quick actions: add virtual cash, search stocks, and open position actions.",
        ],
      },
      {
        title: "Performance chart",
        id: "performance-chart",
        paragraphs: [
          "The performance chart updates as your account changes. New accounts may show a short or sparse history until more account activity is recorded.",
        ],
      },
    ],
  },
  {
    path: "trading/add-cash",
    category: "Trading",
    title: "Adding Virtual Cash",
    description: "Increase paper buying power with simulated cash deposits.",
    intro: ["Add Cash increases paper buying power only. It does not deposit or transfer real money."],
    sections: [
      {
        title: "How to add cash",
        id: "how-to-add-cash",
        bullets: [
          "Open Add Cash from the dashboard.",
          "Choose a quick amount or enter a custom amount.",
          "Confirm the action to update your virtual cash balance.",
        ],
      },
      {
        title: "Limits and meaning",
        id: "limits-and-meaning",
        paragraphs: [
          "Single virtual cash additions may be limited. Added cash is part of the simulation and has no monetary value, withdrawal right, or investment meaning.",
        ],
      },
    ],
  },
  {
    path: "trading/discover-stocks",
    category: "Trading",
    title: "Discovering Stocks",
    description: "Use search, trending stocks, movers, sector rails, and news.",
    intro: ["The Trade page helps you find symbols before opening a stock detail page."],
    sections: [
      {
        title: "Search",
        id: "search",
        paragraphs: [
          "Use the search bar to look up a stock by ticker or company name. Select a result to open its detail page.",
        ],
      },
      {
        title: "Discovery sections",
        id: "discovery-sections",
        bullets: [
          "Trending stocks show actively highlighted symbols.",
          "Top movers today shows symbols with larger daily percentage moves.",
          "Take a look at highlights selected large-company names.",
          "Discover by sector groups symbols into themed rails.",
          "Market news links out to provider articles when available.",
        ],
      },
      {
        title: "Challenge mode",
        id: "challenge-mode",
        paragraphs: [
          "When you enter Trade from a challenge, the page keeps you in challenge mode so paper trades affect that challenge bankroll instead of your main portfolio.",
        ],
      },
    ],
  },
  {
    path: "trading/stock-detail",
    category: "Trading",
    title: "Stock Detail Pages",
    description: "Read symbol details, charts, company profile, news, and your position.",
    intro: ["A stock detail page combines market information with your simulated order ticket and position summary."],
    sections: [
      {
        title: "Price chart",
        id: "price-chart",
        paragraphs: [
          "Use the chart range controls to switch between short-term, year-to-date, multi-year, all-time, or custom date views. Hovering the chart shows the nearest displayed point when available.",
        ],
      },
      {
        title: "Quote and company details",
        id: "quote-and-company-details",
        bullets: [
          "Current price and daily change.",
          "Open, previous close, day high, and day low.",
          "Exchange, industry, market capitalization, IPO date, and currency when available.",
          "Latest related news when available.",
        ],
      },
      {
        title: "Position summary",
        id: "position-summary",
        paragraphs: [
          "The position panel shows your portfolio value, shares owned, average cost, and simulated position value for that symbol. If you own shares in your main portfolio, you can also open the Sell flow from this panel.",
        ],
      },
    ],
  },
  {
    path: "trading/buy-sell",
    category: "Trading",
    title: "Buying and Selling Stocks",
    description: "StockZeo supports market-only paper orders.",
    intro: ["StockZeo supports market-only paper orders. Limit orders, options, crypto, and live brokerage execution are not supported."],
    sections: [
      {
        title: "Buying",
        id: "buying",
        paragraphs: [
          "Choose Buy, select whether to enter dollars or shares, review the estimated price, estimated total, estimated shares, and available cash, then submit the simulated order. StockZeo independently checks the latest available price and your virtual cash before completing the trade.",
        ],
      },
      {
        title: "Selling",
        id: "selling",
        paragraphs: [
          "Choose Sell, enter dollars or shares, review the estimate, and submit. StockZeo checks that you own enough simulated shares before reducing or closing the holding.",
        ],
      },
      {
        title: "Sell a position",
        id: "sell-a-position",
        paragraphs: [
          "Sell lets you close part or all of an existing simulated position. You can enter an estimated dollar value or share quantity, review the order, and confirm it. The paper sell can fail if the executable price is unavailable or the amount exceeds your position.",
        ],
      },
      {
        title: "Why estimates can differ",
        id: "why-estimates-can-differ",
        paragraphs: [
          "Displayed prices are estimates. A paper trade may execute at a different simulated price or be rejected if a valid price is not available when the order is processed.",
        ],
      },
    ],
  },
  {
    path: "trading/portfolio-holdings",
    category: "Trading",
    title: "Portfolio and Holdings",
    description: "How StockZeo tracks positions, performance, and account history.",
    intro: [
      "The portfolio system tracks virtual cash, securities value, realized gains, unrealized gains, holdings, and transaction history.",
    ],
    sections: [
      {
        title: "Holdings",
        id: "holdings",
        paragraphs: [
          "Each holding shows the symbol, company name, quantity, average cost, current price, daily change, and simulated value when available.",
        ],
      },
      {
        title: "Gains and losses",
        id: "gains-and-losses",
        paragraphs: [
          "Unrealized gain or loss compares the current simulated value with average cost while you still hold shares. Realized gain or loss updates when shares are sold.",
        ],
      },
      {
        title: "Trade history",
        id: "trade-history",
        paragraphs: [
          "Trade history records simulated buys and sells, including symbol, side, quantity, price, total amount, and time. Paper-trading records may remain visible until you delete your account or the feature changes.",
        ],
      },
    ],
  },
  {
    path: "trading/market-data",
    category: "Trading",
    title: "Market Data and Delays",
    description: "Market data availability, caching, and simulated execution rules.",
    intro: ["StockZeo uses external market-data sources for quotes, profiles, charts, search, and news."],
    sections: [
      {
        title: "Data can be delayed",
        id: "data-can-be-delayed",
        paragraphs: [
          "Quotes, company profiles, charts, search results, and news may be delayed, cached, stale, incomplete, inaccurate, provider-limited, or unavailable. StockZeo is for education and paper trading only, and its data should not be relied on for live execution decisions.",
        ],
      },
      {
        title: "Caching",
        id: "caching",
        paragraphs: [
          "Some market information is temporarily cached to keep pages fast and reduce provider load. That means a displayed price, company profile, chart, or news item may not update immediately.",
        ],
      },
      {
        title: "If data is unavailable",
        id: "if-data-is-unavailable",
        paragraphs: [
          "Trading is blocked when StockZeo cannot obtain a valid current price. Market news, search, profiles, or chart ranges may also appear empty during provider limits or outages.",
        ],
      },
    ],
  },
  {
    path: "community/friends",
    category: "Community",
    title: "Friends",
    description: "Find friends, manage requests, and view friend activity.",
    intro: ["Friends let you connect with other StockZeo users and see recent paper-trading activity from accepted friends."],
    sections: [
      {
        title: "Find and add friends",
        id: "find-and-add-friends",
        paragraphs: [
          "Search by name or email from the Friends page. Select Add to send a friend request. The other user must accept before they appear in your friends list.",
        ],
      },
      {
        title: "Manage requests",
        id: "manage-requests",
        bullets: [
          "Incoming requests can be accepted or declined.",
          "Sent requests show as pending until the other user responds.",
          "Accepted friends can be removed from your friends list.",
        ],
      },
      {
        title: "Friend activity",
        id: "friend-activity",
        paragraphs: [
          "Friend activity can show recent simulated trades from accepted friends. Do not treat friend activity as investment advice or a recommendation to copy another user's decisions.",
        ],
      },
    ],
  },
  {
    path: "community/challenges",
    category: "Community",
    title: "Challenges",
    description: "Use separate paper-trading bankrolls for focused challenges.",
    intro: ["Challenges give you a separate virtual bankroll and scoreboard for a focused goal or competition."],
    sections: [
      {
        title: "Finding challenges",
        id: "finding-challenges",
        paragraphs: [
          "Open Challenges to browse available arenas, search by title, and review featured, beginner, profit, risk, speed, global, or campus options when available.",
        ],
      },
      {
        title: "Joining and trading",
        id: "joining-and-trading",
        paragraphs: [
          "Join an active challenge to create a separate challenge account. Enter challenge mode from the challenge page before trading so simulated orders affect the challenge bankroll instead of your main portfolio.",
        ],
      },
      {
        title: "Leaderboards",
        id: "leaderboards",
        paragraphs: [
          "Leaderboards compare simulated challenge performance for eligible participants. Rankings are educational and social only unless StockZeo separately publishes written rules for a specific promotion.",
        ],
      },
      {
        title: "Leaving",
        id: "leaving",
        paragraphs: [
          "Leaving a challenge removes your participation and related challenge account data for that challenge. Your main portfolio is not changed by challenge entry or exit.",
        ],
      },
    ],
  },
  {
    path: "community/campus",
    category: "Community",
    title: "Campus Arena",
    description: "Verify a school email to access eligible campus features.",
    intro: ["Campus Arena unlocks eligible school-specific leaderboards and private competitions after school email verification."],
    sections: [
      {
        title: "Verify a campus email",
        id: "verify-a-campus-email",
        bullets: [
          "Open Account Settings.",
          "Enter a school email address you are authorized to access.",
          "Open the verification link sent to that school inbox.",
          "Return to StockZeo to use eligible campus features.",
        ],
      },
      {
        title: "Switching schools",
        id: "switching-schools",
        paragraphs: [
          "If you verify a new school email later, your campus access may switch to the new school and replace the prior campus leaderboard access.",
        ],
      },
      {
        title: "Campus visibility",
        id: "campus-visibility",
        paragraphs: [
          "Campus competitions may display your ranking and simulated performance to eligible participants. Do not verify a school email unless you control or are authorized to use that inbox.",
        ],
      },
    ],
  },
  {
    path: "community/achievements",
    category: "Community",
    title: "Achievements",
    description: "Milestones awarded as you use StockZeo.",
    intro: ["Achievements mark milestones in your StockZeo account and challenge activity."],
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
          "Achievements unlock after qualifying actions such as creating an account, placing a first paper trade, joining a challenge, trading in a challenge, or reaching certain simulated performance milestones.",
        ],
      },
      {
        title: "Where to see them",
        id: "where-to-see-them",
        paragraphs: [
          "A small achievements preview appears on the dashboard. The Achievements page shows more complete progress when available.",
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
      "Effective date: July 31, 2026.",
      "This Privacy Policy explains how StockZeo collects, uses, stores, and shares information when you use the StockZeo web application and Support Docs. StockZeo is an educational paper-trading application, not a brokerage or bank.",
    ],
    sections: [
      {
        title: "Information we collect",
        id: "information-we-collect",
        bullets: [
          "Account information: your first name, last name, email address, age, account creation information, sign-in method information, and onboarding status.",
          "Authentication information: sign-in session data and, if you choose it, Google sign-in information returned by that provider. StockZeo does not store or display your plaintext password.",
          "Paper-trading activity: virtual cash balances, portfolio history, holdings, paper trades, performance calculations, and achievements.",
          "Guest activity: before you create an account, a signed guest portfolio, holdings, paper trades, and history are stored in IndexedDB in your browser. StockZeo receives requested orders and the signed state needed to verify server-priced trades, but does not create an account record unless you choose to register and import that portfolio.",
          "Community and challenge activity: friend requests and statuses, challenge participation, challenge positions and trades, challenge progress, rankings, and achievement completions.",
          "Campus features: an eligible school email address, its school domain, campus membership, and verification-request records when you use campus competitions or verify a secondary school email.",
          "Device and usage information: browser cookies or similar session storage, request information used for security and abuse prevention, and onboarding progress saved in your browser local storage.",
          "Product analytics: page views and privacy-limited product events such as onboarding, search, and paper-trade actions. StockZeo's custom analytics events are designed not to include names, email addresses, user IDs, stock symbols, or exact balances and order values.",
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
          "Fetch and cache market quotes, historical prices, company information, and news used in the educational experience.",
          "Secure the service, apply rate limits, investigate errors, prevent abuse, and operate StockZeo.",
          "Respond to support requests and communicate about verification or account issues.",
          "Measure product activation, reliability, and feature demand so StockZeo can improve the service.",
        ],
      },
      {
        title: "Service providers and sharing",
        id: "service-providers-and-sharing",
        lead: [
          "StockZeo does not sell personal information. Information is shared only as needed to operate the application, provide features you request, comply with law, or protect the service and its users.",
        ],
        bullets: [
          "Authentication and data-hosting providers process account, session, and application records needed to run StockZeo.",
          "Google receives and processes sign-in activity only when you choose the applicable sign-in option, subject to Google's policies.",
          "Market-data providers receive stock symbols or search terms needed to retrieve market information. StockZeo does not intentionally send your StockZeo profile or trading history with those market-data requests.",
          "Email-delivery providers may process school verification messages or account-related messages.",
          "Analytics providers may process page-view, event, browser, device, and coarse request information needed to measure service usage. StockZeo configures custom product events to omit direct account identifiers, stock symbols, and exact balances or order values.",
          "Authorized StockZeo operators may review account, portfolio, challenge, campus, market-health, or security information as needed to operate and protect StockZeo.",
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
          "StockZeo keeps account and paper-trading records for as long as your account is maintained and as reasonably necessary to operate, secure, troubleshoot, and document the service. Market-data cache records are stored for application performance and are not intended to identify individual users. Verification links expire, although related verification and membership records may be kept for security, support, or feature operations.",
          "You can delete your account from Account Settings. To request access to or correction of your personal information, use Contact Support in these Support Docs. Requests may require identity verification, and some information may be retained where reasonably necessary for security, legal obligations, or dispute resolution.",
          "You can reset or export a guest portfolio from the guest dashboard. Clearing site data in your browser also removes the local copy. After a confirmed account import, StockZeo removes the local guest copy from that browser.",
        ],
      },
      {
        title: "Security and your choices",
        id: "security-and-your-choices",
        paragraphs: [
          "StockZeo uses account authentication, user-scoped access controls, independent paper-trade validation, same-site request protections, and rate limits. No method of transmission or storage is guaranteed to be completely secure.",
          "You can choose not to use Google sign-in, friendships, campus verification, or challenges. You may update available profile and security settings in the application. Do not send passwords, access tokens, or private credentials in a support request.",
        ],
      },
      {
        title: "Children, changes, and contact",
        id: "children-changes-and-contact",
        paragraphs: [
          "StockZeo is not intended for children under 13, and users under 13 must not create an account or provide personal information through the service.",
          "We may update this policy as the product changes. A revised policy will be posted here with an updated effective date. For privacy requests or questions, use the Contact Support page in these Support Docs.",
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
      "Effective date: July 31, 2026.",
      "These Terms of Use govern your access to and use of StockZeo. By using a guest portfolio, creating an account, or signing in, you agree to these Terms and the Privacy Policy.",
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
          "StockZeo obtains quotes, charts, profiles, search results, and news from external providers. Data may be delayed, cached, inaccurate, incomplete, unavailable, or subject to provider limits.",
          "For simulated market orders, StockZeo obtains a price when processing the order. A displayed price may differ from the simulated execution price, and a paper order may be rejected when no valid market price is available.",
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
          "Access another user's account or attempt to bypass authentication, authorization, rate limits, or other safeguards.",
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
          "For questions, account concerns, or requests relating to these Terms, use the Contact Support page in these Support Docs.",
        ],
      },
    ],
  },
  {
    path: "trust/privacy-security",
    category: "Trust",
    title: "Privacy and Security",
    description: "How StockZeo protects accounts and personal activity.",
    intro: [
      "StockZeo is designed so signed-in users can access their own account data and paper-trading activity, while sensitive actions require an authenticated session.",
    ],
    sections: [
      {
        title: "Account safeguards",
        id: "account-safeguards",
        bullets: [
          "Keep your email account and StockZeo password secure.",
          "Use password reset if you suspect your password is exposed.",
          "Do not share reset links, sign-in links, or campus verification links.",
          "Sign out on shared devices.",
          "Contact support if you notice activity you do not recognize.",
        ],
      },
      {
        title: "Trading safeguards",
        id: "trading-safeguards",
        paragraphs: [
          "StockZeo validates paper trades independently before updating your simulated account. A displayed estimate is not a guarantee that a paper order will be accepted.",
        ],
      },
      {
        title: "Information to avoid sending",
        id: "information-to-avoid-sending",
        paragraphs: [
          "Do not send passwords, one-time links, access tokens, private keys, government ID numbers, bank information, or brokerage credentials in a support request.",
        ],
      },
    ],
  },
  {
    path: "trust/troubleshooting",
    category: "Trust",
    title: "Troubleshooting",
    description: "Common account, trading, market data, friends, and challenge issues.",
    intro: ["Use these checks before contacting support."],
    sections: [
      {
        title: "I cannot sign in",
        id: "i-cannot-sign-in",
        paragraphs: [
          "Check your email and password, request a password reset, or try Google sign-in again. If you recently changed your email, check both inboxes for confirmation messages.",
        ],
      },
      {
        title: "My account looks empty",
        id: "my-account-looks-empty",
        paragraphs: [
          "Refresh the page and make sure you are signed into the same account you used before. New accounts may need a moment to prepare starter portfolio data.",
        ],
      },
      {
        title: "A trade failed",
        id: "a-trade-failed",
        paragraphs: [
          "Common causes include an invalid symbol, unavailable market price, insufficient virtual cash, insufficient simulated shares, too many rapid requests, or trying to trade outside the currently selected challenge context.",
        ],
      },
      {
        title: "News or search is empty",
        id: "news-or-search-is-empty",
        paragraphs: ["Market-data sources may be unavailable, delayed, rate limited, or missing coverage for the requested symbol."],
      },
      {
        title: "Friend or challenge data is missing",
        id: "friend-or-challenge-data-is-missing",
        paragraphs: [
          "Friend activity appears after requests are accepted and friends place paper trades. Challenge leaderboards may require joining the challenge, waiting for rankings to update, or verifying campus access for private campus competitions.",
        ],
      },
      {
        title: "Campus verification did not arrive",
        id: "campus-verification-did-not-arrive",
        paragraphs: [
          "Check the school inbox, spam folder, and whether you typed the school email correctly. Verification links expire, so request a new one from Account Settings if needed.",
        ],
      },
    ],
  },
  {
    path: "trust/faq",
    category: "Trust",
    title: "FAQ",
    description: "Frequently asked questions about StockZeo paper trading.",
    intro: [],
    sections: [
      {
        title: "Is StockZeo real trading?",
        id: "is-stockzeo-real-trading",
        paragraphs: ["No. StockZeo is paper trading only. It does not execute live trades or connect to a brokerage account."],
      },
      {
        title: "Can I withdraw starter cash or added cash?",
        id: "can-i-withdraw-starter-cash-or-added-cash",
        paragraphs: ["No. Starter cash and added cash are virtual only and have no monetary value."],
      },
      {
        title: "Are prices live?",
        id: "are-prices-live",
        paragraphs: ["Prices may be real-time, delayed, cached, incomplete, or unavailable depending on market-data coverage and provider limits."],
      },
      {
        title: "Does StockZeo give advice?",
        id: "does-stockzeo-give-advice",
        paragraphs: ["No. StockZeo is educational software and does not provide investment, legal, tax, or financial advice."],
      },
      {
        title: "Can I use StockZeo on mobile?",
        id: "can-i-use-stockzeo-on-mobile",
        paragraphs: [
          "StockZeo is built as a responsive web app, so you can use it in a modern mobile browser. A separate native mobile app is not required to use the current product.",
        ],
      },
      {
        title: "Why did my simulated order price differ from the screen?",
        id: "why-did-my-simulated-order-price-differ-from-the-screen",
        paragraphs: [
          "Displayed quotes are estimates. StockZeo checks the latest available price when processing a paper order, so the simulated execution price can differ or the order can be rejected.",
        ],
      },
    ],
  },
  {
    path: "trust/contact-support",
    category: "Trust",
    title: "Contact Support",
    description: "Contact StockZeo about account, privacy, security, or product issues.",
    intro: ["Use the contact button on this page to open a support email with the right subject. Include enough detail to identify the page and action involved."],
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
          "Whether the issue happened after signup, social sign-in, trading, adding virtual cash, selling a position, friend activity, challenge activity, campus verification, or settings changes",
          "For privacy requests, specify whether you are requesting access, correction, or deletion of account information",
        ],
        paragraphs: ["Do not send passwords, one-time links, access tokens, private credentials, brokerage credentials, or bank information."],
      },
    ],
  },
];

export const supportGroups: SupportGroup[] = [
  { label: "Account", items: documents.filter((document) => document.category === "Account") },
  { label: "Trading", items: documents.filter((document) => document.category === "Trading") },
  { label: "Community", items: documents.filter((document) => document.category === "Community") },
  { label: "Trust", items: documents.filter((document) => document.category === "Trust") },
];

export const supportDocuments = documents;

export function getSupportDocument(path: string) {
  return documents.find((document) => document.path === path);
}
