import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

const sidebars: SidebarsConfig = {
  docs: [
    "index",
    "getting-started",
    {
      type: "category",
      label: "Account",
      items: ["account/create-account", "account/password-reset", "account/oauth", "account/settings"],
    },
    {
      type: "category",
      label: "Trading",
      items: ["trading/dashboard", "trading/portfolio-holdings", "trading/buy-sell", "trading/watchlists", "trading/market-data"],
    },
    {
      type: "category",
      label: "Growth",
      items: ["growth/challenges", "growth/achievements"],
    },
    {
      type: "category",
      label: "Trust",
      items: ["trust/privacy-security", "trust/troubleshooting", "trust/faq", "trust/contact-support"],
    },
    {
      type: "category",
      label: "Operations",
      items: ["operations/admin", "operations/deployment"],
    },
  ],
};

export default sidebars;
