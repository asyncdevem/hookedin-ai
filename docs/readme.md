# HookedIn Documentation

Welcome to HookedIn's documentation! This directory contains all essential guides for understanding and working with the HookedIn platform.

---

## 📚 Documentation Index

### **🎯 Core Documentation**

1. **[Features Plan](features-plan.md)** ⭐ **MASTER PLAN** - Community & Engagement features roadmap
2. **[Security Guidelines](security.md)** - Security best practices and implementation
3. **[Deployment Guide](deployment.md)** - Self-hosted and SaaS deployment instructions

### **💡 Feature Documentation**

#### **Authentication & Security**
- **[Authentication System](authentication-system.md)** - Email/password, OAuth (LinkedIn/GitHub), verification, password reset

#### **Subscription & Credits System**
- **[Plans Implementation](plans-implementation.md)** - Credits-based subscription model, pricing tiers, and access control
- **[Admin Dynamic Pricing](admin-dynamic-pricing.md)** - Dynamic pricing management for all tiers
- **[Admin Trials & Coupons](admin-trials-and-coupons.md)** - Beta access, trial management, and coupon system

#### **Content Creation & Management**
- **[AI Personalization](ai-personalization.md)** - Custom AI personalities, system prompts, and profile-based generation
- **[Content Ideas Management](content-ideas-management.md)** - Capture, organize, and schedule content ideas
- **[Media Library](media-library.md)** - Upload, manage, and attach media to posts (S3-based)
- **[Blog & Content Management](blog-content-management.md)** - Create and publish blog posts with Markdown

#### **Technical Features**
- **[MCP Tools Implementation](mcp-tools-implementation.md)** - Model Context Protocol tools for AI agents
- **[Multi-User Profile System](multi-user-profile-system.md)** - User profiles, settings, and account management
- **[Timezone Scheduling](timezone-scheduling.md)** - Complete guide to timezone handling in post scheduling

---

## 🗂️ Documentation Structure

```
docs/
├── readme.md (this file)
│
├── 🎯 Core
│   ├── features-plan.md ⭐ Master roadmap
│   ├── security.md
│   └── deployment.md
│
├── 🔐 Authentication & Security
│   └── authentication-system.md
│
├── 💰 Subscription & Business
│   ├── plans-implementation.md
│   ├── admin-dynamic-pricing.md
│   └── admin-trials-and-coupons.md
│
├── 🤖 AI & Generation
│   ├── ai-personalization.md
│   └── mcp-tools-implementation.md
│
├── 📝 Content Management
│   ├── content-ideas-management.md
│   ├── media-library.md
│   └── blog-content-management.md
│
└── ⚙️ Technical Features
    ├── multi-user-profile-system.md
    └── timezone-scheduling.md
```

---

## 🆕 Recently Updated

| Document | Last Updated | Status | Description |
|----------|--------------|--------|-------------|
| **features-plan.md** | Jan 2025 | 📋 Planning | Master plan for Community & Engagement features |
| **authentication-system.md** | Jan 2025 | ✅ Production | Complete auth system documentation |
| **content-ideas-management.md** | Jan 2025 | ✅ Production | Content ideas & planning system |
| **media-library.md** | Jan 2025 | ✅ Production | Media upload & management (S3) |
| **blog-content-management.md** | Jan 2025 | ✅ Production | Blog CMS with Markdown support |
| timezone-scheduling.md | Aug 2026 | ✅ Stable | Complete timezone handling guide |
| admin-dynamic-pricing.md | May 2026 | ✅ Production | Dynamic pricing management |
| admin-trials-and-coupons.md | May 2026 | ✅ Production | Trial and coupon system |

---

## 🚀 Quick Start Guides

### **For New Developers**
1. Read [Features Plan](features-plan.md) to understand the upcoming community features
2. Review [Plans Implementation](plans-implementation.md) for the credits-based business model
3. Check [Security Guidelines](security.md) for security best practices
4. Review [Deployment Guide](deployment.md) for environment setup

### **For Feature Development**

#### **Working on Community Features**
→ Start with [Features Plan](features-plan.md) - Comprehensive roadmap with phased implementation

#### **Working on Authentication**
→ [Authentication System](authentication-system.md) - Complete auth implementation guide  
→ [Security Guidelines](security.md) - Security best practices

#### **Working on Content Features**
→ [Content Ideas Management](content-ideas-management.md) - Ideas system  
→ [Media Library](media-library.md) - Media upload and management  
→ [Blog & Content Management](blog-content-management.md) - Blog CMS

#### **Working on Subscriptions**
→ [Plans Implementation](plans-implementation.md) - Complete credits system documentation

#### **Working on AI Generation**
→ [AI Personalization](ai-personalization.md) - Personality types and custom prompts

#### **Working on Scheduling**
→ [Timezone Scheduling](timezone-scheduling.md) - Timezone conversion and validation

#### **Working on Admin Tools**
→ [Admin Dynamic Pricing](admin-dynamic-pricing.md) + [Admin Trials & Coupons](admin-trials-and-coupons.md)

---

## 📐 Documentation Standards

All documentation follows these standards:

### **File Naming**
- Use lowercase with hyphens: `feature-name.md`
- Be descriptive: `admin-dynamic-pricing.md` not `pricing.md`
- Use `.md` extension for all documentation

### **Document Structure**
```markdown
# Feature Name

## Overview
Brief description of what this is

## How It Works
User flow and technical explanation

## Implementation Details
- Database schema
- API endpoints
- Code examples

## Configuration
Environment variables and setup

## Testing & Verification
How to verify it's working

## Common Issues & Solutions
Known problems and fixes

---
**Last Updated:** [Date]
**Status:** [Planning | In Development | Production]
**Version:** [Version Number]
```

### **Code Examples**
- Always include working code snippets
- Add comments explaining key parts
- Include error handling examples
- Provide SQL queries for database verification

### **Cross-References**
- Link to related documentation
- Reference relevant sections in other docs
- Keep links relative: `[text](file.md)` not absolute paths

---

## 🎯 Project Context

### **HookedIn Business Model**

HookedIn is a **credits-based LinkedIn content creation platform** with four subscription tiers:

| Tier | Price | Credits/Month | Key Features |
|------|-------|---------------|--------------|
| Free | $0 | 10 (one-time) | Format tool (unlimited), 10 AI generations |
| Starter | $19 | 100 | All post types, 10 scheduled posts |
| Pro | $49 | 300 | Unlimited scheduling, analytics, API access |
| Business | $99 | 750 | Bulk generation, white-label, dedicated support |

**Key Principles:**
- **Format feature is always free** (lead magnet)
- **Credits required for AI generation and scheduling**
- **Tier multipliers for rewards** (Pro = 1.5x, Business = 2.0x)

### **Upcoming Features (Phase Plan)**

The [Features Plan](features-plan.md) outlines 6 major engagement features:

1. **Streak Rewards** - Gamified daily posting with credit bonuses
2. **Referral Program** - Viral growth with passive earnings
3. **Community Feed** - Internal showcase with Featured Post
4. **Accountability Pods** - Small groups for mutual support
5. **Leaderboards** - Global rankings across all metrics
6. **Badge System** - Achievement recognition

**Implementation:** Phased approach over 15 weeks with dedicated Git branches.

---

## 🔐 Security & Best Practices

### **Critical Security Points**
- All API keys encrypted in database (AES-256)
- JWT tokens for authentication (7-day expiry)
- Rate limiting on all sensitive endpoints
- SQL injection prevention (Prisma ORM with parameterized queries)
- XSS protection (input sanitization)
- CSRF protection (token validation)

See [Security Guidelines](security.md) for complete details.

### **Timezone Handling**
⚠️ **CRITICAL:** Always use proper timezone conversion for scheduling.

- Store all times in **UTC** in database
- Convert user's local time to UTC before storing
- Convert UTC back to user's timezone for display
- Use proper regex for timezone detection: `/[+-]\d{2}:\d{2}$/`

See [Timezone Scheduling](timezone-scheduling.md) for implementation guide.

### **Credits System**
- Always check user has sufficient credits before operations
- Deduct credits atomically using database transactions
- Log all credit transactions in `activity_logs`
- Never allow negative credit balances
- Format feature must remain free (no credit check)

See [Plans Implementation](plans-implementation.md) for details.

---

## 🛠️ Development Workflow

### **Git Branch Strategy**
```
main (production)
  ├── feature/engagement-database (Phase 1)
  ├── feature/streak-rewards (Phase 2)
  ├── feature/referral-program (Phase 3)
  ├── feature/badges (Phase 4)
  ├── feature/leaderboards (Phase 5)
  ├── feature/community-feed (Phase 6)
  ├── feature/accountability-pods (Phase 7)
  └── feature/engagement-integration (Phase 8)
```

### **Commit Message Format**
```
[FEATURE] Brief description

- Bullet point changes
- Another change
- Fix or improvement

Related to: #issue-number
```

### **Pull Request Process**
1. Create feature branch from `main`
2. Implement feature with tests
3. Update relevant documentation
4. Create PR with detailed description
5. Code review and approval
6. Squash merge to `main`
7. Tag release: `v1.x-feature-name`

---

## 📞 Support & Resources

### **For Questions About:**
- **Project Context**: See [../AGENTS.md](../AGENTS.md) in root directory
- **Security**: See [Security Guidelines](security.md)
- **Deployment**: See [Deployment Guide](deployment.md)
- **Features Roadmap**: See [Features Plan](features-plan.md)

### **External Resources**
- **Next.js Documentation**: https://nextjs.org/docs
- **Prisma Documentation**: https://www.prisma.io/docs
- **LinkedIn API**: https://learn.microsoft.com/en-us/linkedin/
- **Google Gemini API**: https://ai.google.dev/docs

---

## 🔄 Changelog

### **v3.0 - January 2025**
- ✅ Documentation cleanup (removed 12 outdated files)
- ✅ Standardized file naming (lowercase-with-hyphens)
- ✅ Added comprehensive Features Plan
- ✅ Reorganized structure for clarity
- ✅ Updated all cross-references

### **v2.0 - August 2026**
- ✅ Added timezone scheduling guide
- ✅ Updated admin features documentation
- ✅ Added trial and coupon system docs

### **v1.0 - May 2026**
- ✅ Initial documentation structure
- ✅ Core feature documentation
- ✅ Security guidelines

---

## 📊 Documentation Health

| Metric | Status |
|--------|--------|
| Total Documents | 15 |
| Up-to-Date (< 6 months) | 9 |
| Stable (production) | 14 |
| Planned (not implemented) | 1 (features-plan) |
| Consistency Score | 100% ✅ |
| Cross-Reference Health | ✅ All links valid |

---

**Last Updated:** January 2025  
**Documentation Version:** 3.0  
**Project Version:** 1.2  
**Maintained by:** Development Team

---

## 📄 License

This documentation is part of the HookedIn project. For licensing information, see the root LICENSE file.
