import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightSidebarTopics from "starlight-sidebar-topics";
import { remarkMermaidSvg } from "./plugins/remark-mermaid-svg.mjs";

const siteBase = process.env.SITE_BASE ?? "/nodus-docs";

export default defineConfig({
  site: "https://nodus-social.github.io",
  base: siteBase,
  markdown: {
    remarkPlugins: [remarkMermaidSvg],
  },
  integrations: [
    starlight({
      title: "Nodus Documentation",
      description:
        "Complete five-book handbook for Nodus: overview & comparisons, server hosting (Docker & Podman + per-service distribution), ActivityPub -> Nodus Sync -> Misskey/Mastodon protocols, per-service backend engineering, and frontend/API/SDK docs.",
      customCss: ["./src/styles/custom.css"],
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/nodus-social",
        },
      ],
      plugins: [
        starlightSidebarTopics([
          {
            label: "About Nodus",
            id: "overview",
            link: "/overview/",
            icon: "open-book",
            items: [
              {
                label: "Chapter 1: Introduction & Vision",
                items: [
                  { label: "1.1 Welcome to Nodus", slug: "overview" },
                  {
                    label: "1.2 The Fediverse Problems Nodus Solves",
                    slug: "overview/vision-and-problems",
                  },
                ],
              },
              {
                label: "Chapter 2: Landscape & User Experience",
                items: [
                  {
                    label: "2.1 Nodus vs. Mastodon, Misskey & Pleroma",
                    slug: "overview/comparison",
                  },
                  { label: "2.2 Feature Tour: A Day on Nodus", slug: "overview/features" },
                  {
                    label: "2.3 Discovery & Recommendations (Retired)",
                    slug: "overview/recommendations",
                  },
                ],
              },
              {
                label: "Chapter 3: Architecture & Design Decisions",
                items: [
                  { label: "3.1 How the Pieces Fit Together", slug: "overview/system-map" },
                  {
                    label: "3.2 Architectural Decisions & Trade-offs",
                    slug: "overview/decisions",
                  },
                  {
                    label: "3.3 Data-Flow & Interactivity Contract",
                    slug: "overview/data-flow-contract",
                  },
                ],
              },
            ],
          },
          {
            label: "Server Hosting",
            id: "hosting",
            link: "/hosting/",
            icon: "setting",
            items: [
              {
                label: "Chapter 1: Planning & Prerequisites",
                items: [
                  { label: "1.1 Choosing Your Deployment Path", slug: "hosting" },
                  { label: "1.2 DNS, TLS, Postgres & Keys", slug: "hosting/prerequisites" },
                ],
              },
              {
                label: "Chapter 2: Deployment Paths (Docker & Podman)",
                items: [
                  {
                    label: "2.1 Deployment Path 1: Nodus AIO",
                    slug: "hosting/aio-quickstart",
                  },
                  {
                    label: "2.2 Deployment Path 2: Multi-Role Containers",
                    slug: "hosting/multi-role",
                  },
                  {
                    label: "2.3 Migrating from Nodus AIO to Multi-Role Containers",
                    slug: "hosting/migrating-aio-to-multi-role",
                  },
                  {
                    label: "2.4 Fallback Path: Umbrella Binary & Systemd",
                    slug: "hosting/umbrella-and-systemd",
                  },
                ],
              },
              {
                label: "Chapter 3: Ingress, Configuration & Security",
                items: [
                  {
                    label: "3.1 Reverse Proxy, HTTP/3 & Streaming",
                    slug: "hosting/ingress-and-http3",
                  },
                  { label: "3.2 Environment Variable Reference", slug: "hosting/configuration" },
                  { label: "3.3 Security & Abuse Hardening", slug: "hosting/security-hardening" },
                ],
              },
              {
                label: "Chapter 4: Day-2 Operations",
                items: [
                  {
                    label: "4.1 Upgrades, Migrations & Atomic SSR Swaps",
                    slug: "hosting/operations",
                  },
                  {
                    label: "4.2 Health Checks, Pruning & Troubleshooting",
                    slug: "hosting/monitoring-and-maintenance",
                  },
                ],
              },
              {
                label: "Chapter 5: Service-by-Service Operations & Distribution",
                items: [
                  {
                    label: "5.1 Service Distribution Matrix & Topologies",
                    slug: "hosting/services-overview",
                  },
                  {
                    label: "5.2 Edge & Core HTTP Services",
                    items: [
                      { label: "5.2.1 nodus-api", slug: "hosting/service-api" },
                      { label: "5.2.2 nodus-media", slug: "hosting/service-media" },
                      { label: "5.2.3 nodus-web", slug: "hosting/service-web" },
                    ],
                  },
                  {
                    label: "5.3 Background & Maintenance Workers",
                    items: [
                      { label: "5.3.1 nodus-prune", slug: "hosting/service-prune" },
                      { label: "5.3.2 nodus-scan", slug: "hosting/service-scan" },
                    ],
                  },
                  {
                    label: "5.4 Real-Time & Operational Services",
                    items: [
                      { label: "5.4.1 nodus-propagator", slug: "hosting/service-propagator" },
                      { label: "5.4.2 nodus-docs", slug: "hosting/service-docs" },
                    ],
                  },
                  {
                    label: "5.5 Nodus Sync Protocol v1 Services",
                    items: [
                      {
                        label: "5.5.1 nodus-sync-provider",
                        slug: "hosting/service-sync-provider",
                      },
                      {
                        label: "5.5.2 nodus-sync-listener",
                        slug: "hosting/service-sync-listener",
                      },
                    ],
                  },
                  {
                    label: "5.6 Recommendation Services (Retired)",
                    items: [
                      {
                        label: "5.6.1 nodus-feed & nodus-calc (Retired)",
                        slug: "hosting/service-recommender",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            label: "Protocols",
            id: "protocols",
            link: "/protocols/",
            icon: "document",
            items: [
              {
                label: "Chapter 1: ActivityPub Foundations",
                items: [
                  { label: "1.1 The Protocol Story", slug: "protocols" },
                  {
                    label: "1.2 Discovery, Actors & HTTP Signatures",
                    slug: "protocols/activitypub",
                  },
                  {
                    label: "1.3 Activities, Addressing & Delivery Guarantees",
                    slug: "protocols/activitypub-objects",
                  },
                  {
                    label: "1.4 Where Push-Only ActivityPub Falls Short",
                    slug: "protocols/activitypub-limits",
                  },
                ],
              },
              {
                label: "Chapter 2: Nodus Sync Protocol v1",
                items: [
                  {
                    label: "2.1 Overview, Discovery & HTTP/3 Transport",
                    slug: "protocols/nodus-sync",
                  },
                  {
                    label: "2.2 Level 1: Eventless Dedup Catch-Up",
                    slug: "protocols/nodus-sync-dedup",
                  },
                  {
                    label: "2.3 Level 2: Streaming, Leases, Coalescing & Gap Recovery",
                    slug: "protocols/nodus-sync-streaming",
                  },
                  {
                    label: "2.4 Full Instance Sync & ActivityPub Deduplication",
                    slug: "protocols/nodus-sync-full-sync-and-ap-dedup",
                  },
                ],
              },
              {
                label: "Chapter 3: Misskey & Mastodon Compatibility",
                items: [
                  {
                    label: "3.1 Misskey Native Hybrid & Live Remote Timelines",
                    slug: "protocols/compat-misskey",
                  },
                  {
                    label: "3.2 Mastodon Backfill, Delete Reconciliation & Politeness",
                    slug: "protocols/compat-mastodon",
                  },
                  {
                    label: "3.3 Peer Negotiation & Cross-Protocol Coexistence",
                    slug: "protocols/advanced-federation",
                  },
                ],
              },
              {
                label: "Chapter 4: Machine-Checked XML Wire Contracts",
                items: [
                  {
                    label: "4.1 Wire Contract Schemas",
                    items: [
                      { label: "Shared Types", slug: "protocols/reference/shared-types" },
                      { label: "Dedup Contract (Level 1)", slug: "protocols/reference/sync-dedup" },
                      {
                        label: "Stream Contract (Level 2)",
                        slug: "protocols/reference/sync-stream",
                      },
                    ],
                  },
                  {
                    label: "4.2 Exchange Flows & Invariants",
                    items: [
                      { label: "Dedup Exchanges", slug: "protocols/reference/dedup-exchange" },
                      {
                        label: "Stream & Lease Exchanges",
                        slug: "protocols/reference/stream-exchange",
                      },
                      {
                        label: "Invariant Verification Matrix",
                        slug: "protocols/reference/invariants",
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            label: "Backend Development",
            id: "backend",
            link: "/backend/",
            icon: "laptop",
            items: [
              {
                label: "Chapter 1: Workspace & Service Architecture",
                items: [
                  { label: "1.1 Backend Architecture Story", slug: "backend" },
                  {
                    label: "1.2 Editions, Build Rules & Testing Discipline",
                    slug: "backend/workspace",
                  },
                  {
                    label: "1.3 Service Boundaries, IPC & the Umbrella Binary",
                    slug: "backend/service-boundaries",
                  },
                ],
              },
              {
                label: "Chapter 2: Data, Storage & Delivery",
                items: [
                  {
                    label: "2.1 The SQL Seam, ULIDs & Materialized Timelines",
                    slug: "backend/storage",
                  },
                  {
                    label: "2.2 Schema Evolution & Key Tables",
                    slug: "backend/migrations-and-schema",
                  },
                  {
                    label: "2.3 Outbound Delivery Queue & Retention Pruning",
                    slug: "backend/delivery-and-pruning",
                  },
                  {
                    label: "2.4 Data Paths, Ingestion & Worker Ownership",
                    slug: "backend/data-paths",
                  },
                ],
              },
              {
                label: "Chapter 3: Core HTTP Services (api & media)",
                items: [
                  { label: "3.1 Developing nodus-api", slug: "backend/service-api" },
                  { label: "3.2 Developing nodus-media", slug: "backend/service-media" },
                  {
                    label: "3.3 Backfill, Media Proxy, BlurHash & Translation",
                    slug: "backend/federation-media",
                  },
                  {
                    label: "3.4 Auth, OIDC, Invites & Session Security",
                    slug: "backend/auth-and-security",
                  },
                ],
              },
              {
                label: "Chapter 4: Background Workers (scan & prune)",
                items: [
                  { label: "4.1 Developing nodus-scan", slug: "backend/service-scan" },
                  { label: "4.2 Developing nodus-prune", slug: "backend/service-prune" },
                ],
              },
              {
                label: "Chapter 5: Real-Time & Operational Services",
                items: [
                  { label: "5.1 Developing nodus-propagator", slug: "backend/service-propagator" },
                  { label: "5.2 Developing nodus-docs", slug: "backend/service-docs" },
                ],
              },
              {
                label: "Chapter 6: Nodus Sync Protocol Services",
                items: [
                  {
                    label: "6.1 Developing nodus-sync-provider",
                    slug: "backend/service-sync-provider",
                  },
                  {
                    label: "6.2 Developing nodus-sync-listener",
                    slug: "backend/service-sync-listener",
                  },
                  {
                    label: "6.3 Shared sync-protocol Crate & Contract Tests",
                    slug: "backend/services",
                  },
                ],
              },
              {
                label: "Chapter 7: Recommendation Services (Retired)",
                items: [
                  { label: "7.1 Developing nodus-feed (Retired)", slug: "backend/service-feed" },
                  { label: "7.2 Developing nodus-calc (Retired)", slug: "backend/service-calc" },
                  {
                    label: "7.3 Ranking, Similarity & Diversity Algorithms (Retired)",
                    slug: "backend/recommender",
                  },
                ],
              },
            ],
          },
          {
            label: "Frontend, APIs & SDK",
            id: "frontend-sdk",
            link: "/frontend-sdk/",
            icon: "puzzle",
            items: [
              {
                label: "Chapter 1: Server API Surface",
                items: [
                  { label: "1.1 From Wire API to Rendered Pixel", slug: "frontend-sdk" },
                  {
                    label: "1.2 Canonical Nodus HTTP, SSE & WS APIs",
                    slug: "frontend-sdk/provided-apis",
                  },
                  {
                    label: "1.3 Mastodon & Misskey Compatibility and OpenAPI",
                    slug: "frontend-sdk/compat-and-openapi",
                  },
                ],
              },
              {
                label: "Chapter 2: The Nodus Client SDK",
                items: [
                  {
                    label: "2.1 SDK Architecture: Nodus-First & matrix-rust-sdk Inspired",
                    slug: "frontend-sdk/nodus-sdk",
                  },
                  {
                    label: "2.2 Ports, State Machine, Caching & Sync",
                    slug: "frontend-sdk/sdk-ports-and-state",
                  },
                  {
                    label: "2.3 Building a 3rd-Party Client Cookbook",
                    slug: "frontend-sdk/sdk-client-guide",
                  },
                ],
              },
              {
                label: "Chapter 3: The nodus-web Leptos Frontend",
                items: [
                  {
                    label: "3.1 Core-First SSR, JSON Islands & Instant Prefetch",
                    slug: "frontend-sdk/web-architecture",
                  },
                  {
                    label: "3.2 Mobile Performance & Scroll Stability",
                    slug: "frontend-sdk/web-ui-perf",
                  },
                  {
                    label: "3.3 Media Framing, Sensitive Content & Keyboard Accessibility",
                    slug: "frontend-sdk/web-a11y-and-media",
                  },
                  {
                    label: "3.4 Data Flow, Interactivity & Staleness Prevention",
                    slug: "frontend-sdk/web-data-and-interactivity",
                  },
                ],
              },
            ],
          },
        ]),
      ],
    }),
  ],
});
