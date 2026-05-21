import React from 'react';
import ComponentCreator from '@docusaurus/ComponentCreator';

export default [
  {
    path: '/',
    component: ComponentCreator('/', '63f'),
    routes: [
      {
        path: '/',
        component: ComponentCreator('/', 'ef1'),
        routes: [
          {
            path: '/',
            component: ComponentCreator('/', 'ee1'),
            routes: [
              {
                path: '/account/create-account',
                component: ComponentCreator('/account/create-account', '249'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/account/oauth',
                component: ComponentCreator('/account/oauth', '3cf'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/account/password-reset',
                component: ComponentCreator('/account/password-reset', 'f10'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/account/settings',
                component: ComponentCreator('/account/settings', '6ec'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/getting-started',
                component: ComponentCreator('/getting-started', 'ac2'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/growth/achievements',
                component: ComponentCreator('/growth/achievements', '978'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/growth/challenges',
                component: ComponentCreator('/growth/challenges', '372'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/operations/admin',
                component: ComponentCreator('/operations/admin', '3d8'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/operations/deployment',
                component: ComponentCreator('/operations/deployment', 'a07'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trading/buy-sell',
                component: ComponentCreator('/trading/buy-sell', '784'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trading/dashboard',
                component: ComponentCreator('/trading/dashboard', '8ab'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trading/market-data',
                component: ComponentCreator('/trading/market-data', '0fd'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trading/portfolio-holdings',
                component: ComponentCreator('/trading/portfolio-holdings', '14c'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trading/watchlists',
                component: ComponentCreator('/trading/watchlists', 'dea'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trust/contact-support',
                component: ComponentCreator('/trust/contact-support', '8e2'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trust/faq',
                component: ComponentCreator('/trust/faq', '028'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trust/privacy-security',
                component: ComponentCreator('/trust/privacy-security', '9b2'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/trust/troubleshooting',
                component: ComponentCreator('/trust/troubleshooting', '80d'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/',
                component: ComponentCreator('/', 'bea'),
                exact: true,
                sidebar: "docs"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    path: '*',
    component: ComponentCreator('*'),
  },
];
