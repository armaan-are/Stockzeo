import {
  absoluteUrl,
  jsonLd,
} from "@/app/seo";
import {
  getSupportDocument,
  supportDocuments,
  supportGroups,
  type SupportDocument,
} from "@/lib/support/content";
import StockzeoLogo from "@/components/stockzeo-logo";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import styles from "../support.module.css";

type Props = {
  params: Promise<{ slug?: string[] }>;
};

function supportHref(path: string) {
  return path ? `/support/${path}` : "/support";
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const document = getSupportDocument(slug?.join("/") ?? "");

  if (!document) {
    return {};
  }

  return {
    alternates: {
      canonical: supportHref(document.path),
    },
    title: document.path ? document.title : undefined,
    description: document.description,
    openGraph: {
      description: document.description,
      title: document.path
        ? `${document.title} | StockZeo Support Docs`
        : "StockZeo Support Docs",
      type: "article",
      url: supportHref(document.path),
    },
  };
}

function SupportNavigation({ current }: { current: SupportDocument }) {
  const isCurrent = (path: string) => path === current.path;

  return (
    <>
      <Link
        className={`${styles.sideLink} ${isCurrent("") ? styles.sideLinkActive : ""}`}
        href="/support"
      >
        Stockzeo Support Home
      </Link>
      <Link
        className={`${styles.sideLink} ${
          isCurrent("getting-started") ? styles.sideLinkActive : ""
        }`}
        href="/support/getting-started"
      >
        Getting Started
      </Link>
      {supportGroups.map((group) => (
        <div className={styles.sideGroup} key={group.label}>
          <Link className={styles.sideGroupTitle} href={supportHref(group.items[0].path)}>
            {group.label}
          </Link>
          <div className={styles.sideGroupItems}>
            {group.items.map((document) => (
              <Link
                className={`${styles.sideLink} ${
                  isCurrent(document.path) ? styles.sideLinkActive : ""
                }`}
                href={supportHref(document.path)}
                key={document.path}
              >
                {document.title}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

async function SupportHeader({ currentPath }: { currentPath: string }) {
  let isSignedIn = false;

  if (hasSupabaseConfig()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isSignedIn = Boolean(user);
  }

  const loginPath = `/login?next=${encodeURIComponent(supportHref(currentPath))}`;

  return (
    <header className={styles.header}>
      <nav aria-label="Main" className={styles.nav}>
        <div className={styles.navLeft}>
          <Link className={styles.logoLink} href="/" aria-label="StockZeo home">
            <StockzeoLogo className={styles.logo} priority />
          </Link>
          <Link className={styles.brand} href="/support">
            Support Docs
          </Link>
        </div>
        <div className={styles.navRight}>
          <Link className={styles.accountLink} href="/support/trust/contact-support">
            Contact
          </Link>
          <Link className={styles.accountLink} href={isSignedIn ? "/account" : loginPath}>
            {isSignedIn ? "Account" : "Log in"}
          </Link>
        </div>
      </nav>
    </header>
  );
}

function DocumentBody({ document }: { document: SupportDocument }) {
  const supportEmail = (
    process.env.SUPPORT_EMAIL ??
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ??
    "website@armaanare.com"
  ).trim();
  const supportHref = supportEmail
    ? `mailto:${supportEmail}?subject=${encodeURIComponent("StockZeo support request")}&body=${encodeURIComponent("Issue type (account, privacy, security, or product):\nPage or action:\nApproximate time and time zone:\nBrowser and device:\nWhat happened:\n\nDo not include passwords, sign-in links, tokens, banking information, or brokerage credentials.")}`
    : "";

  return (
    <article className={styles.article}>
      <h1>{document.title}</h1>
      {document.intro.map((paragraph, index) => (
        <p key={paragraph}>
          {document.path === "" && index === 1 ? (
            <>
              Start with <Link href="/support/getting-started">Getting Started</Link>, then use
              the sidebar to find the workflow you need.
            </>
          ) : (
            paragraph
          )}
        </p>
      ))}
      {document.path === "trust/contact-support" ? (
        <div className={styles.contactCard}>
          {supportHref ? (
            <>
              <a className={styles.contactButton} href={supportHref}>
                Email StockZeo support
              </a>
              <p>
                Messages go to <strong>{supportEmail}</strong>. Do not include passwords, tokens, or financial credentials.
              </p>
            </>
          ) : (
            <p role="status">
              Direct email support is temporarily unavailable. Please try again later.
              {process.env.NODE_ENV === "development" ? (
                <> Configure <code>SUPPORT_EMAIL</code> before launch.</>
              ) : null}
            </p>
          )}
        </div>
      ) : null}
      {document.sections.map((section) => (
        <section key={section.id}>
          <h2 id={section.id}>{section.title}</h2>
          {section.lead?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.bullets ? (
            <ul>
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          ) : null}
          {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.code ? <pre className={styles.code}>{section.code}</pre> : null}
        </section>
      ))}
    </article>
  );
}

export default async function SupportDocumentPage({ params }: Props) {
  const { slug } = await params;
  const document = getSupportDocument(slug?.join("/") ?? "");

  if (!document) {
    notFound();
  }

  const currentIndex = supportDocuments.indexOf(document);
  const previousDocument = supportDocuments[currentIndex - 1];
  const nextDocument = supportDocuments[currentIndex + 1];
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: document.title,
      description: document.description,
      url: absoluteUrl(supportHref(document.path)),
      author: {
        "@type": "Organization",
        name: "StockZeo",
      },
      publisher: {
        "@type": "Organization",
        name: "StockZeo",
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/favicons/android-chrome-512x512.png"),
        },
      },
      mainEntityOfPage: absoluteUrl(supportHref(document.path)),
      inLanguage: "en-US",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          item: absoluteUrl("/support"),
          name: "Support",
          position: 1,
        },
        ...(document.path
          ? [
              {
                "@type": "ListItem",
                item: absoluteUrl(supportHref(document.path)),
                name: document.title,
                position: 2,
              },
            ]
          : []),
      ],
    },
  ];

  return (
    <div className={`${styles.site} support-site-root`}>
      <script
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
        type="application/ld+json"
      />
      <a className={styles.skip} href="#support-main">
        Skip to main content
      </a>
      <SupportHeader currentPath={document.path} />
      <details className={styles.mobileNavigation}>
        <summary>Browse documentation</summary>
        <nav aria-label="Mobile docs navigation" className={styles.mobileLinks}>
          <SupportNavigation current={document} />
        </nav>
      </details>
      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <nav aria-label="Docs sidebar">
            <SupportNavigation current={document} />
          </nav>
        </aside>
        <main className={styles.main} id="support-main">
          <div>
            <nav aria-label="Breadcrumbs" className={styles.crumbs}>
              <Link className={styles.crumbLink} href="/support">
                Home
              </Link>
              {document.category ? (
                <>
                  <span>/</span>
                  <span>{document.category}</span>
                </>
              ) : null}
              {document.path ? (
                <>
                  <span>/</span>
                  <span>{document.title}</span>
                </>
              ) : null}
            </nav>
            <DocumentBody document={document} />
            <nav aria-label="Docs pages" className={styles.pagination}>
              {previousDocument ? (
                <Link className={styles.paginationLink} href={supportHref(previousDocument.path)}>
                  <span className={styles.paginationLabel}>Previous</span>
                  {previousDocument.title}
                </Link>
              ) : (
                <span />
              )}
              {nextDocument ? (
                <Link
                  className={`${styles.paginationLink} ${styles.paginationNext}`}
                  href={supportHref(nextDocument.path)}
                >
                  <span className={styles.paginationLabel}>Next</span>
                  {nextDocument.title}
                </Link>
              ) : null}
            </nav>
          </div>
          {document.sections.length ? (
            <aside aria-label="On this page" className={styles.toc}>
              <p className={styles.tocTitle}>On this page</p>
              {document.sections.map((section) => (
                <a className={styles.tocLink} href={`#${section.id}`} key={section.id}>
                  {section.title}
                </a>
              ))}
            </aside>
          ) : null}
        </main>
      </div>
    </div>
  );
}
