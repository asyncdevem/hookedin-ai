# HookedIn Documentation

Welcome to the HookedIn documentation! This directory contains comprehensive guides for developers working on the HookedIn platform.

---

## 📚 Table of Contents

### **Core Documentation**

1. **[AGENTS.md](../AGENTS.md)** - Main project context and guidelines for AI agents
2. **[SECURITY.md](SECURITY.md)** - Security best practices and guidelines

### **Feature Documentation**

#### **Authentication & Users**
- **[Forgot Password & OAuth Linking](forgot-password-and-oauth-linking.md)** - Password reset and OAuth account linking
- **[GitHub OAuth Email Permission Fix](github-oauth-email-permission-fix.md)** - Fixing GitHub email permission issues
- **[LinkedIn Onboarding Fix](linkedin-onboarding-fix.md)** - LinkedIn OAuth onboarding improvements
- **[Multi-User Profile System](MULTI_USER_PROFILE_SYSTEM.md)** - User profiles and settings

#### **AI & Content Generation**
- **[AI Personalization](ai-personalization.md)** - Custom AI personalities and system prompts
- **[MCP Tools Implementation](MCP_TOOLS_IMPLEMENTATION.md)** - Model Context Protocol tools for AI agents

#### **Scheduling & Timezone**
- **[Timezone Scheduling](TIMEZONE_SCHEDULING.md)** ⭐ **NEW** - Complete guide to timezone handling in post scheduling

#### **Subscription & Payments**
- **[Subscription System](subscription-system.md)** - Overview of subscription architecture
- **[Subscription Implementation Summary](subscription-implementation-summary.md)** - Implementation details
- **[Subscription Flow Verification](subscription-flow-verification.md)** - Testing and verification
- **[Subscription Upgrade Flow](subscription-upgrade-flow.md)** - User upgrade process
- **[Plans Implementation](PLANS_IMPLEMENTATION.md)** - Pricing tiers and features

#### **Admin Features**
- **[Admin Trials & Coupons](admin-trials-and-coupons.md)** - Beta access and trial management
- **[Admin Dynamic Pricing](admin-dynamic-pricing.md)** - Dynamic pricing management

#### **LinkedIn Integration**
- **[Enabling Organization Access](enabling-organization-access.md)** - Posting to LinkedIn org pages
- **[Request Community Management API](request-community-management-api.md)** - LinkedIn API approval process

#### **Email & Configuration**
- **[Email Configuration](email-configuration.md)** - Resend email setup and templates

### **Deployment**
- **[Deployment Guide](deployment.md)** - Comprehensive deployment instructions
- **[Deployment Ready](deployment-ready.md)** - Pre-deployment checklist

### **Historical Records**
- **[Task 8 Completion Summary](TASK-8-COMPLETION-SUMMARY.md)** - Forgot password implementation record
- **[Implementation Summary](IMPLEMENTATION_SUMMARY.md)** - Feature implementation timeline

---

## 🆕 Recently Updated

| Document | Last Updated | Description |
|----------|--------------|-------------|
| **TIMEZONE_SCHEDULING.md** | Aug 30, 2026 | Complete timezone handling guide with bug fixes |
| AGENTS.md | Aug 30, 2026 | Updated with timezone system details |
| admin-dynamic-pricing.md | May 11, 2026 | Dynamic pricing management |
| admin-trials-and-coupons.md | May 11, 2026 | Trial and coupon system |

---

## 🔍 Quick Links by Topic

### **For New Developers**
1. Start with [AGENTS.md](../AGENTS.md) for project overview
2. Read [SECURITY.md](SECURITY.md) for security guidelines
3. Review [Deployment Guide](deployment.md) for setup

### **Working on Scheduling**
1. **[Timezone Scheduling](TIMEZONE_SCHEDULING.md)** - Must-read for timezone handling
2. [MCP Tools Implementation](MCP_TOOLS_IMPLEMENTATION.md) - Schedule tool details

### **Working on Authentication**
1. [Forgot Password & OAuth Linking](forgot-password-and-oauth-linking.md)
2. [LinkedIn Onboarding Fix](linkedin-onboarding-fix.md)
3. [GitHub OAuth Email Permission Fix](github-oauth-email-permission-fix.md)

### **Working on Subscriptions**
1. [Subscription System](subscription-system.md) - Start here
2. [Plans Implementation](PLANS_IMPLEMENTATION.md) - Pricing tiers
3. [Admin Dynamic Pricing](admin-dynamic-pricing.md) - Price management

### **Working on Admin Features**
1. [Admin Trials & Coupons](admin-trials-and-coupons.md)
2. [Admin Dynamic Pricing](admin-dynamic-pricing.md)

---

## 📝 Documentation Standards

When adding new documentation:

1. **Use Markdown** - All docs should be `.md` files
2. **Include Date** - Add "Last Updated: [Date]" at bottom
3. **Code Examples** - Include working code snippets
4. **SQL Queries** - Provide database verification queries
5. **Testing** - Include test scenarios and expected results
6. **Links** - Cross-reference related documents

### **Template Structure**

```markdown
# Feature Name

## Overview
Brief description of the feature

## How It Works
User flow and technical explanation

## Implementation Details
Code snippets, database schema, API endpoints

## Testing
Test cases and verification steps

## Common Issues
Known problems and solutions

## References
External links and resources

---
**Last Updated:** [Date]
**Version:** [Version]
**Maintained by:** [Team/Person]
```

---

## 🚨 Important Notes

### **Timezone Handling**
As of August 30, 2026, all scheduling must use proper timezone conversion. See [TIMEZONE_SCHEDULING.md](TIMEZONE_SCHEDULING.md) for complete details.

**Key points:**
- Always store times in UTC
- Convert user's local time to UTC before storing
- Convert UTC back to user's timezone for display
- Use regex pattern `/[+-]\d{2}:\d{2}$/` to detect timezone offsets (not `includes('-')`)

### **Credits System**
HookedIn uses a credits-based subscription model:
- Free tier: 10 credits (one-time)
- Format feature is always free (no credits)
- Generate and schedule require credits
- See [AGENTS.md](../AGENTS.md) for full pricing

### **Security**
- All API keys are encrypted in database
- JWT tokens for authentication
- Rate limiting on sensitive endpoints
- See [SECURITY.md](SECURITY.md) for guidelines

---

## 🔄 Deprecated Features

Currently, there are no deprecated features. All documented features are active and supported.

If a feature is deprecated in the future, it will be moved to a `deprecated/` subdirectory with a clear notice.

---

## 📞 Support

For questions about documentation:
- Check [AGENTS.md](../AGENTS.md) first for project context
- Search this directory for relevant topics
- Check historical records in `TASK-*` files for implementation details

---

**Last Updated:** August 30, 2026  
**Documentation Version:** 2.0  
**Project Version:** 1.1
