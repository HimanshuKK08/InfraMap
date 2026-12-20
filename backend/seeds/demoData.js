export const DEMO_PASSWORD = 'DemoPassword123!';

export const DEMO_USERS = [
  // Platform Admin
  {
    name: 'Sarah Chen',
    email: 'admin@inframap.demo',
    platformRole: 'platform_admin',
  },

  // NovaTech (SaaS / Cloud Collaboration) — Primary Demo Organization
  { name: 'Marcus Vance', email: 'head@novatech.demo' },
  { name: 'Elena Rostova', email: 'lead.project@novatech.demo' },
  { name: 'David Kim', email: 'lead.team@novatech.demo' },
  { name: 'Priya Nair', email: 'dev@novatech.demo' },
  { name: "Liam O'Connor", email: 'liam.oconnor@novatech.demo' },
  { name: 'Sofia Martinez', email: 'sofia.martinez@novatech.demo' },
  { name: 'Noah Patel', email: 'noah.patel@novatech.demo' },
  { name: 'Chloe Bennett', email: 'chloe.bennett@novatech.demo' },
  { name: 'Arjun Mehta', email: 'arjun.mehta@novatech.demo' },
  { name: 'Vikram Rao', email: 'vikram.rao@novatech.demo' },
  { name: 'Tessa Novak', email: 'tessa.novak@novatech.demo' },
  { name: 'Clara Lindholm', email: 'clara.lindholm@novatech.demo' },
  { name: 'Owen Gallagher', email: 'owen.gallagher@novatech.demo' },
  { name: 'Mateo Alvarez', email: 'mateo.alvarez@novatech.demo' },
  { name: 'Nadia Mansour', email: 'nadia.mansour@novatech.demo' },
  { name: 'Ryan Cho', email: 'ryan.cho@novatech.demo' },

  // FinEdge (Fintech / Payments)
  { name: 'Amara Okafor', email: 'head@finedge.demo' },
  { name: 'Victor Chen', email: 'victor.chen@finedge.demo' },
  { name: 'Hannah Brooks', email: 'hannah.brooks@finedge.demo' },
  { name: 'Omar Farooq', email: 'omar.farooq@finedge.demo' },
  { name: 'Mei-Ling Zhou', email: 'meiling.zhou@finedge.demo' },

  // MedCore (Healthcare Technology)
  { name: 'Dr. Rachel Foster', email: 'head@medcore.demo' },
  { name: 'Ethan Wright', email: 'ethan.wright@medcore.demo' },
  { name: 'Zara Al-Mansoor', email: 'zara.almansoor@medcore.demo' },
  { name: 'Lucas Silva', email: 'lucas.silva@medcore.demo' },

  // ByteForge (Developer Tools & CI/CD)
  { name: 'Kenji Takahashi', email: 'head@byteforge.demo' },
  { name: 'Nina Kowalski', email: 'nina.kowalski@byteforge.demo' },
  { name: 'Mateo Diaz', email: 'mateo.diaz@byteforge.demo' },
  { name: 'Grace Park', email: 'grace.park@byteforge.demo' },

  // CartFlow (E-Commerce & Logistics)
  { name: 'Daniela Morales', email: 'head@cartflow.demo' },
  { name: 'Samira Haddad', email: 'samira.haddad@cartflow.demo' },
  { name: 'Toby Evans', email: 'toby.evans@cartflow.demo' },
  { name: 'Aria Lindqvist', email: 'aria.lindqvist@cartflow.demo' },
];

export const DEMO_ORGANIZATIONS = [
  {
    name: 'NovaTech',
    description:
      'Cloud collaboration and real-time workspace infrastructure for distributed engineering teams.',
    headEmail: 'head@novatech.demo',
    status: 'active',
    members: [
      'lead.project@novatech.demo',
      'lead.team@novatech.demo',
      'dev@novatech.demo',
      'liam.oconnor@novatech.demo',
      'sofia.martinez@novatech.demo',
      'noah.patel@novatech.demo',
      'chloe.bennett@novatech.demo',
      'arjun.mehta@novatech.demo',
      'vikram.rao@novatech.demo',
      'tessa.novak@novatech.demo',
      'clara.lindholm@novatech.demo',
      'owen.gallagher@novatech.demo',
      'mateo.alvarez@novatech.demo',
      'nadia.mansour@novatech.demo',
      'ryan.cho@novatech.demo',
    ],
    invitations: [
      { email: 'alex.rivera@novatech.demo', invitationType: 'member' },
      { email: 'jordan.taylor@novatech.demo', invitationType: 'member' },
    ],
    projects: [
      {
        name: 'Customer Portal',
        description:
          'Self-service tenant portal, SSO onboarding, and subscription management.',
        repositoryUrl: 'https://github.com/novatech/customer-portal',
        leadEmail: 'lead.project@novatech.demo',
        members: [
          'lead.team@novatech.demo',
          'dev@novatech.demo',
          'liam.oconnor@novatech.demo',
          'sofia.martinez@novatech.demo',
          'noah.patel@novatech.demo',
          'chloe.bennett@novatech.demo',
          'arjun.mehta@novatech.demo',
          'vikram.rao@novatech.demo',
          'tessa.novak@novatech.demo',
          'clara.lindholm@novatech.demo',
          'owen.gallagher@novatech.demo',
          'ryan.cho@novatech.demo',
        ],
        teams: [
          {
            name: 'Frontend Team',
            description:
              'React customer dashboard, accessibility, and design system integration.',
            leadEmail: 'lead.team@novatech.demo',
            members: [
              'chloe.bennett@novatech.demo',
              'liam.oconnor@novatech.demo',
              'tessa.novak@novatech.demo',
              'clara.lindholm@novatech.demo',
              'ryan.cho@novatech.demo',
            ],
            joinRequests: [
              'sofia.martinez@novatech.demo',
              'noah.patel@novatech.demo',
            ],
          },
          {
            name: 'Backend API Team',
            description:
              'Core REST services, tenant isolation, and billing webhook handlers.',
            leadEmail: 'liam.oconnor@novatech.demo',
            members: [
              'dev@novatech.demo',
              'noah.patel@novatech.demo',
              'vikram.rao@novatech.demo',
              'owen.gallagher@novatech.demo',
            ],
          },
          {
            name: 'DevOps & SRE',
            description:
              'Kubernetes clusters, CI/CD pipelines, and observability.',
            leadEmail: 'sofia.martinez@novatech.demo',
            members: [
              'chloe.bennett@novatech.demo',
              'owen.gallagher@novatech.demo',
              'vikram.rao@novatech.demo',
              'ryan.cho@novatech.demo',
            ],
            joinRequests: ['dev@novatech.demo'],
          },
          {
            name: 'QA Automation',
            description:
              'End-to-end Playwright suites, load testing, and release gates.',
            leadEmail: 'arjun.mehta@novatech.demo',
            members: [
              'tessa.novak@novatech.demo',
              'clara.lindholm@novatech.demo',
              'dev@novatech.demo',
            ],
          },
          {
            name: 'Design System',
            description:
              'Shared UI primitives, tokens, and component documentation.',
            leadEmail: 'chloe.bennett@novatech.demo',
            members: [
              'lead.team@novatech.demo',
              'tessa.novak@novatech.demo',
              'clara.lindholm@novatech.demo',
            ],
          },
        ],
      },
      {
        name: 'Analytics Platform',
        description:
          'Event ingestion pipeline and customer usage telemetry dashboards.',
        repositoryUrl: 'https://github.com/novatech/analytics-platform',
        leadEmail: 'noah.patel@novatech.demo',
        members: [
          'lead.project@novatech.demo',
          'dev@novatech.demo',
          'sofia.martinez@novatech.demo',
          'chloe.bennett@novatech.demo',
          'vikram.rao@novatech.demo',
          'tessa.novak@novatech.demo',
          'arjun.mehta@novatech.demo',
          'mateo.alvarez@novatech.demo',
          'nadia.mansour@novatech.demo',
        ],
        teams: [
          {
            name: 'Data Pipeline',
            description:
              'Stream processing, schema validation, and warehouse sync.',
            leadEmail: 'noah.patel@novatech.demo',
            members: [
              'dev@novatech.demo',
              'lead.project@novatech.demo',
              'vikram.rao@novatech.demo',
              'mateo.alvarez@novatech.demo',
            ],
          },
          {
            name: 'Visualization',
            description: 'Interactive query builder and reporting charts.',
            leadEmail: 'chloe.bennett@novatech.demo',
            members: [
              'sofia.martinez@novatech.demo',
              'tessa.novak@novatech.demo',
              'arjun.mehta@novatech.demo',
              'nadia.mansour@novatech.demo',
            ],
          },
          {
            name: 'Query Engine',
            description:
              'Distributed SQL execution, caching, and query optimization.',
            leadEmail: 'vikram.rao@novatech.demo',
            members: [
              'noah.patel@novatech.demo',
              'mateo.alvarez@novatech.demo',
              'nadia.mansour@novatech.demo',
            ],
          },
          {
            name: 'Telemetry SDK',
            description:
              'Lightweight browser and Node.js event batching SDKs.',
            leadEmail: 'tessa.novak@novatech.demo',
            members: [
              'dev@novatech.demo',
              'arjun.mehta@novatech.demo',
              'chloe.bennett@novatech.demo',
            ],
          },
        ],
      },
      {
        name: 'Billing Engine',
        description:
          'Usage-based metering, invoicing, and payment provider orchestration.',
        repositoryUrl: 'https://github.com/novatech/billing-engine',
        leadEmail: 'liam.oconnor@novatech.demo',
        members: [
          'noah.patel@novatech.demo',
          'sofia.martinez@novatech.demo',
          'chloe.bennett@novatech.demo',
          'clara.lindholm@novatech.demo',
          'owen.gallagher@novatech.demo',
          'arjun.mehta@novatech.demo',
          'ryan.cho@novatech.demo',
          'nadia.mansour@novatech.demo',
        ],
        teams: [
          {
            name: 'Ledger Core',
            description: 'Double-entry accounting and invoice generation.',
            leadEmail: 'liam.oconnor@novatech.demo',
            members: [
              'noah.patel@novatech.demo',
              'clara.lindholm@novatech.demo',
              'owen.gallagher@novatech.demo',
              'nadia.mansour@novatech.demo',
            ],
          },
          {
            name: 'Webhook Integrations',
            description: 'Stripe/Adyen event ingestion and retry queues.',
            leadEmail: 'sofia.martinez@novatech.demo',
            members: [
              'chloe.bennett@novatech.demo',
              'ryan.cho@novatech.demo',
              'arjun.mehta@novatech.demo',
            ],
          },
          {
            name: 'Invoicing & Tax',
            description:
              'PDF invoice rendering, VAT rules, and regional tax calculation.',
            leadEmail: 'clara.lindholm@novatech.demo',
            members: [
              'liam.oconnor@novatech.demo',
              'arjun.mehta@novatech.demo',
              'nadia.mansour@novatech.demo',
            ],
          },
          {
            name: 'Usage Metering',
            description:
              'High-volume API call aggregation and quota enforcement.',
            leadEmail: 'owen.gallagher@novatech.demo',
            members: [
              'noah.patel@novatech.demo',
              'ryan.cho@novatech.demo',
              'sofia.martinez@novatech.demo',
            ],
          },
        ],
      },
      {
        name: 'Developer CLI',
        description:
          'Command-line tooling for local workspace provisioning and deployments.',
        repositoryUrl: 'https://github.com/novatech/dev-cli',
        leadEmail: 'sofia.martinez@novatech.demo',
        members: [
          'liam.oconnor@novatech.demo',
          'mateo.alvarez@novatech.demo',
          'nadia.mansour@novatech.demo',
          'ryan.cho@novatech.demo',
          'vikram.rao@novatech.demo',
          'tessa.novak@novatech.demo',
        ],
        teams: [
          {
            name: 'CLI Runtime',
            description: 'Cross-platform binary distribution and plugin SDK.',
            leadEmail: 'sofia.martinez@novatech.demo',
            members: [
              'liam.oconnor@novatech.demo',
              'ryan.cho@novatech.demo',
              'mateo.alvarez@novatech.demo',
            ],
          },
          {
            name: 'Plugin SDK',
            description:
              'Extensibility hooks and third-party command manifest API.',
            leadEmail: 'mateo.alvarez@novatech.demo',
            members: [
              'tessa.novak@novatech.demo',
              'vikram.rao@novatech.demo',
              'nadia.mansour@novatech.demo',
            ],
          },
          {
            name: 'Auth & Credentials',
            description:
              'OAuth device flow and OS keychain token storage.',
            leadEmail: 'nadia.mansour@novatech.demo',
            members: [
              'liam.oconnor@novatech.demo',
              'sofia.martinez@novatech.demo',
              'ryan.cho@novatech.demo',
            ],
          },
          {
            name: 'Release Engineering',
            description:
              'Homebrew, npm, and signed binary release automation.',
            leadEmail: 'ryan.cho@novatech.demo',
            members: [
              'mateo.alvarez@novatech.demo',
              'tessa.novak@novatech.demo',
              'vikram.rao@novatech.demo',
            ],
          },
        ],
      },
      {
        name: 'Cloud Security & IAM',
        description:
          'Enterprise SSO, RBAC policy evaluation, and zero-trust secret management.',
        repositoryUrl: 'https://github.com/novatech/cloud-security-iam',
        leadEmail: 'chloe.bennett@novatech.demo',
        members: [
          'nadia.mansour@novatech.demo',
          'owen.gallagher@novatech.demo',
          'vikram.rao@novatech.demo',
          'clara.lindholm@novatech.demo',
          'arjun.mehta@novatech.demo',
          'mateo.alvarez@novatech.demo',
        ],
        teams: [
          {
            name: 'Identity & SSO',
            description: 'SAML 2.0, OIDC federation, and SCIM provisioning.',
            leadEmail: 'chloe.bennett@novatech.demo',
            members: [
              'nadia.mansour@novatech.demo',
              'clara.lindholm@novatech.demo',
              'arjun.mehta@novatech.demo',
              'mateo.alvarez@novatech.demo',
            ],
          },
          {
            name: 'Policy Engine',
            description: 'Low-latency RBAC and attribute-based access checks.',
            leadEmail: 'nadia.mansour@novatech.demo',
            members: [
              'vikram.rao@novatech.demo',
              'owen.gallagher@novatech.demo',
              'chloe.bennett@novatech.demo',
            ],
          },
          {
            name: 'Audit Logging',
            description:
              'Tamper-evident security event streams and SIEM exports.',
            leadEmail: 'owen.gallagher@novatech.demo',
            members: [
              'arjun.mehta@novatech.demo',
              'clara.lindholm@novatech.demo',
              'mateo.alvarez@novatech.demo',
            ],
          },
          {
            name: 'Secrets Vault',
            description:
              'Envelope encryption, KMS rotation, and ephemeral credentials.',
            leadEmail: 'vikram.rao@novatech.demo',
            members: [
              'nadia.mansour@novatech.demo',
              'owen.gallagher@novatech.demo',
              'mateo.alvarez@novatech.demo',
            ],
          },
          {
            name: 'Compliance',
            description: 'SOC 2 evidence collection and automated policy scans.',
            leadEmail: 'clara.lindholm@novatech.demo',
            members: [
              'arjun.mehta@novatech.demo',
              'chloe.bennett@novatech.demo',
              'vikram.rao@novatech.demo',
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'FinEdge',
    description:
      'Real-time payment routing, fraud scoring, and treasury settlement APIs.',
    headEmail: 'head@finedge.demo',
    status: 'active',
    members: [
      'victor.chen@finedge.demo',
      'hannah.brooks@finedge.demo',
      'omar.farooq@finedge.demo',
      'meiling.zhou@finedge.demo',
    ],
    invitations: [
      { email: 'lucas.meyer@finedge.demo', invitationType: 'member' },
    ],
    projects: [
      {
        name: 'Payment Gateway',
        description:
          'High-throughput card and ACH processing with multi-acquirer failover.',
        repositoryUrl: 'https://github.com/finedge/payment-gateway',
        leadEmail: 'victor.chen@finedge.demo',
        members: [
          'hannah.brooks@finedge.demo',
          'omar.farooq@finedge.demo',
          'meiling.zhou@finedge.demo',
        ],
        teams: [
          {
            name: 'Core Processing',
            description: 'Authorization routing and idempotency engine.',
            leadEmail: 'victor.chen@finedge.demo',
            members: ['omar.farooq@finedge.demo'],
          },
          {
            name: 'Fraud Detection',
            description: 'Real-time risk scoring and velocity rules.',
            leadEmail: 'hannah.brooks@finedge.demo',
            members: ['meiling.zhou@finedge.demo'],
            joinRequests: ['omar.farooq@finedge.demo'],
          },
          {
            name: 'Settlements',
            description: 'Daily clearing batches and reconciliation.',
            leadEmail: 'meiling.zhou@finedge.demo',
            members: ['hannah.brooks@finedge.demo'],
          },
        ],
      },
      {
        name: 'Merchant Dashboard',
        description:
          'Operations console for payouts, disputes, and transaction search.',
        repositoryUrl: 'https://github.com/finedge/merchant-dashboard',
        leadEmail: 'hannah.brooks@finedge.demo',
        members: ['omar.farooq@finedge.demo', 'meiling.zhou@finedge.demo'],
        teams: [
          {
            name: 'Web App',
            description: 'Merchant-facing UI and dispute workflows.',
            leadEmail: 'hannah.brooks@finedge.demo',
            members: ['omar.farooq@finedge.demo'],
          },
          {
            name: 'Reporting API',
            description: 'CSV/PDF exports and aggregated payout endpoints.',
            leadEmail: 'meiling.zhou@finedge.demo',
            members: ['omar.farooq@finedge.demo'],
          },
        ],
      },
      {
        name: 'Compliance Vault',
        description:
          'Encrypted PII tokenization and automated regulatory audit trails.',
        repositoryUrl: 'https://github.com/finedge/compliance-vault',
        leadEmail: 'meiling.zhou@finedge.demo',
        members: ['victor.chen@finedge.demo'],
        teams: [
          {
            name: 'Audit & KYC',
            description: 'Identity verification hooks and immutable logs.',
            leadEmail: 'meiling.zhou@finedge.demo',
            members: ['victor.chen@finedge.demo'],
          },
        ],
      },
    ],
  },
  {
    name: 'MedCore',
    description:
      'Interoperable clinical data exchange and patient engagement platforms.',
    headEmail: 'head@medcore.demo',
    status: 'active',
    members: [
      'ethan.wright@medcore.demo',
      'zara.almansoor@medcore.demo',
      'lucas.silva@medcore.demo',
    ],
    invitations: [],
    projects: [
      {
        name: 'Patient Portal',
        description:
          'Appointment scheduling, lab results, and secure clinician messaging.',
        repositoryUrl: 'https://github.com/medcore/patient-portal',
        leadEmail: 'ethan.wright@medcore.demo',
        members: ['zara.almansoor@medcore.demo', 'lucas.silva@medcore.demo'],
        teams: [
          {
            name: 'Mobile Care',
            description: 'iOS and Android patient companion apps.',
            leadEmail: 'ethan.wright@medcore.demo',
            members: ['lucas.silva@medcore.demo'],
          },
          {
            name: 'Telehealth Web',
            description: 'WebRTC video consultations and intake forms.',
            leadEmail: 'zara.almansoor@medcore.demo',
            members: ['ethan.wright@medcore.demo'],
          },
        ],
      },
      {
        name: 'EHR Sync Service',
        description:
          'FHIR and HL7 v2 connectors for hospital electronic health records.',
        repositoryUrl: 'https://github.com/medcore/ehr-sync',
        leadEmail: 'zara.almansoor@medcore.demo',
        members: ['ethan.wright@medcore.demo', 'lucas.silva@medcore.demo'],
        teams: [
          {
            name: 'HL7 Connectors',
            description: 'Message parsing and FHIR resource mapping.',
            leadEmail: 'zara.almansoor@medcore.demo',
            members: ['lucas.silva@medcore.demo'],
          },
          {
            name: 'Cloud Infrastructure',
            description: 'HIPAA-compliant VPC, KMS, and backup automation.',
            leadEmail: 'lucas.silva@medcore.demo',
            members: ['ethan.wright@medcore.demo'],
          },
        ],
      },
    ],
  },
  {
    name: 'ByteForge',
    description:
      'High-speed CI/CD runners, container registries, and developer tooling.',
    headEmail: 'head@byteforge.demo',
    status: 'active',
    members: [
      'nina.kowalski@byteforge.demo',
      'mateo.diaz@byteforge.demo',
      'grace.park@byteforge.demo',
    ],
    invitations: [],
    projects: [
      {
        name: 'Runner Orchestrator',
        description:
          'Ephemeral micro-VM build runners with sub-second cold starts.',
        repositoryUrl: 'https://github.com/byteforge/runner-orchestrator',
        leadEmail: 'nina.kowalski@byteforge.demo',
        members: ['mateo.diaz@byteforge.demo', 'grace.park@byteforge.demo'],
        teams: [
          {
            name: 'Scheduler',
            description: 'Job queuing, fair-share allocation, and autoscaling.',
            leadEmail: 'nina.kowalski@byteforge.demo',
            members: ['mateo.diaz@byteforge.demo'],
          },
          {
            name: 'Sandbox Runtime',
            description: 'Firecracker isolation and network policy enforcement.',
            leadEmail: 'mateo.diaz@byteforge.demo',
            members: ['grace.park@byteforge.demo'],
          },
        ],
      },
      {
        name: 'Artifact Registry',
        description:
          'OCI-compliant container and package storage with global caching.',
        repositoryUrl: 'https://github.com/byteforge/artifact-registry',
        leadEmail: 'mateo.diaz@byteforge.demo',
        members: ['nina.kowalski@byteforge.demo', 'grace.park@byteforge.demo'],
        teams: [
          {
            name: 'Storage Engine',
            description: 'Content-addressable blob deduplication and GC.',
            leadEmail: 'mateo.diaz@byteforge.demo',
            members: ['nina.kowalski@byteforge.demo'],
          },
          {
            name: 'Edge CDN',
            description: 'Regional pull-through caches and signed URLs.',
            leadEmail: 'grace.park@byteforge.demo',
            members: ['nina.kowalski@byteforge.demo'],
          },
        ],
      },
      {
        name: 'IDE Extension',
        description:
          'Live build logs and pipeline diagnostics inside VS Code.',
        repositoryUrl: 'https://github.com/byteforge/ide-extension',
        leadEmail: 'grace.park@byteforge.demo',
        members: ['mateo.diaz@byteforge.demo'],
        teams: [
          {
            name: 'Editor Integrations',
            description: 'Language server and status-bar telemetry.',
            leadEmail: 'grace.park@byteforge.demo',
            members: ['mateo.diaz@byteforge.demo'],
          },
        ],
      },
    ],
  },
  {
    name: 'CartFlow',
    description:
      'Headless commerce, multi-warehouse inventory, and checkout optimization.',
    headEmail: 'head@cartflow.demo',
    status: 'active',
    members: [
      'samira.haddad@cartflow.demo',
      'toby.evans@cartflow.demo',
      'aria.lindqvist@cartflow.demo',
    ],
    invitations: [],
    projects: [
      {
        name: 'Inventory Management',
        description:
          'Real-time stock reservations across fulfillment centers.',
        repositoryUrl: 'https://github.com/cartflow/inventory-management',
        leadEmail: 'samira.haddad@cartflow.demo',
        members: ['toby.evans@cartflow.demo', 'aria.lindqvist@cartflow.demo'],
        teams: [
          {
            name: 'Warehouse Sync',
            description: 'WMS barcode events and stock-level webhooks.',
            leadEmail: 'samira.haddad@cartflow.demo',
            members: ['toby.evans@cartflow.demo'],
          },
          {
            name: 'Forecasting',
            description: 'Demand prediction and reorder threshold alerts.',
            leadEmail: 'toby.evans@cartflow.demo',
            members: ['aria.lindqvist@cartflow.demo'],
          },
        ],
      },
      {
        name: 'Checkout Experience',
        description:
          'One-click checkout SDK and dynamic carrier rate calculation.',
        repositoryUrl: 'https://github.com/cartflow/checkout-experience',
        leadEmail: 'aria.lindqvist@cartflow.demo',
        members: ['samira.haddad@cartflow.demo', 'toby.evans@cartflow.demo'],
        teams: [
          {
            name: 'Storefront UI',
            description: 'Embeddable checkout components and localization.',
            leadEmail: 'aria.lindqvist@cartflow.demo',
            members: ['samira.haddad@cartflow.demo'],
          },
          {
            name: 'Shipping Rates',
            description: 'Carrier API aggregation and tax estimation.',
            leadEmail: 'toby.evans@cartflow.demo',
            members: ['aria.lindqvist@cartflow.demo'],
          },
        ],
      },
    ],
  },
];
