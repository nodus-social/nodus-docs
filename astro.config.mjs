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
        "Complete guides for Nodus: overview & comparisons, server hosting, federation & NodusSync protocols, backend engineering, and frontend/API/SDK docs.",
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
              { label: "What is Nodus?", slug: "overview" },
              { label: "Compared to Mastodon & Misskey", slug: "overview/comparison" },
              { label: "Features & User Experience", slug: "overview/features" },
              { label: "Approaches & Design Decisions", slug: "overview/decisions" },
            ],
          },
          {
            label: "Server Hosting",
            id: "hosting",
            link: "/hosting/",
            icon: "setting",
            items: [
              { label: "Hosting Overview", slug: "hosting" },
              { label: "Nodus AIO Quick Start", slug: "hosting/aio-quickstart" },
              { label: "Multi-Role & Ingress", slug: "hosting/multi-role" },
              { label: "Environment Configuration", slug: "hosting/configuration" },
              { label: "Operations & Upgrades", slug: "hosting/operations" },
            ],
          },
          {
            label: "Protocols",
            id: "protocols",
            link: "/protocols/",
            icon: "document",
            items: [
              {
                label: "Protocol Guides",
                items: [
                  { label: "Protocols Overview", slug: "protocols" },
                  { label: "ActivityPub Baseline", slug: "protocols/activitypub" },
                  {
                    label: "Advanced Federation & Misskey Hybrid",
                    slug: "protocols/advanced-federation",
                  },
                  { label: "Nodus Sync Protocol v1", slug: "protocols/nodus-sync" },
                ],
              },
              {
                label: "Wire Contracts (XML)",
                items: [
                  { label: "Shared Types", slug: "protocols/reference/shared-types" },
                  { label: "Dedup Contract (Level 1)", slug: "protocols/reference/sync-dedup" },
                  { label: "Stream Contract (Level 2)", slug: "protocols/reference/sync-stream" },
                ],
              },
              {
                label: "Exchange Rules & Verification",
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
          {
            label: "Backend Development",
            id: "backend",
            link: "/backend/",
            icon: "laptop",
            items: [
              { label: "Backend Overview", slug: "backend" },
              { label: "Workspace & Build Rules", slug: "backend/workspace" },
              { label: "Service Crates & NSP", slug: "backend/services" },
              { label: "Storage & Migrations", slug: "backend/storage" },
              { label: "Backfill, Media & Auth", slug: "backend/federation-media" },
              { label: "Recommender Engine", slug: "backend/recommender" },
            ],
          },
          {
            label: "Frontend, APIs & SDK",
            id: "frontend-sdk",
            link: "/frontend-sdk/",
            icon: "puzzle",
            items: [
              { label: "Overview", slug: "frontend-sdk" },
              { label: "Provided HTTP, SSE & WS APIs", slug: "frontend-sdk/provided-apis" },
              { label: "Nodus Client SDK (nodus-sdk)", slug: "frontend-sdk/nodus-sdk" },
              { label: "3rd-Party Client Cookbook", slug: "frontend-sdk/sdk-client-guide" },
              { label: "nodus-web SSR & Core-First CSR", slug: "frontend-sdk/web-architecture" },
              { label: "UI, A11y & Mobile Performance", slug: "frontend-sdk/web-ui-perf" },
            ],
          },
        ]),
      ],
    }),
  ],
});
