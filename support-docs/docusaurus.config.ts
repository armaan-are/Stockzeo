import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

const config: Config = {
  title: "Stockzeo Support",
  tagline: "Help, operations, and safety docs for Stockzeo",
  url: "https://support.stockzeo.com",
  baseUrl: "/",
  organizationName: "stockzeo",
  projectName: "stockzeo-support",
  onBrokenLinks: "throw",
  onBrokenMarkdownLinks: "warn",
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },
  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.ts",
        },
        blog: false,
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],
  themeConfig: {
    navbar: {
      title: "Stockzeo Support",
      items: [
        { href: "https://stockzeo.com", label: "App", position: "right" },
        { to: "/getting-started", label: "Docs", position: "left" },
      ],
    },
    footer: {
      style: "dark",
      copyright: `Copyright ${new Date().getFullYear()} Stockzeo. Educational paper trading only.`,
    },
    colorMode: {
      defaultMode: "dark",
      disableSwitch: false,
      respectPrefersColorScheme: true,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
