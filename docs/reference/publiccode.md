# publiccode.yml Standard Reference

This document describes the publiccode.yml metadata standard for use in the SovereignSky project. It serves as a reference for aligning our lookup files and software catalog schema with this EU public sector standard.

## What is publiccode.yml?

publiccode.yml is a metadata standard for repositories containing software developed or acquired by Public Administration. It was created by the Italian Digital Transformation Team and is now used across Europe.

**Key characteristics:**
- Lives in the **root of a Git repository** (not in a catalogue)
- Describes **one software project** per file
- Readable by both humans and machines
- Enables automatic indexing and catalogue building

**Adoption:**
- **Mandatory** in Italy for all public software
- Used by Germany's [opencode.de](https://opencode.de)
- Federated into the [EU OSS Catalogue](https://code.europa.eu)
- Used by Netherlands, Sweden, Finland, France

**Current version:** 0.5.0

**Official documentation:** https://yml.publiccode.tools

---

## Schema Overview

### Mandatory Fields

| Field | Type | Description |
|-------|------|-------------|
| `publiccodeYmlVersion` | string | Schema version (e.g., "0.5.0") |
| `name` | string | Software name |
| `url` | URL | Source code repository URL |
| `platforms` | array | Target platforms |
| `developmentStatus` | enum | Development state |
| `softwareType` | enum | Type of software |
| `description/[lang]/shortDescription` | string | Max 150 chars |
| `description/[lang]/longDescription` | string | 150-10000 chars |
| `description/[lang]/features` | array | List of features |
| `legal/license` | SPDX | License identifier |
| `maintenance/type` | enum | Maintenance model |
| `localisation/localisationReady` | boolean | i18n support |
| `localisation/availableLanguages` | array | BCP 47 language tags |

### Key Optional Fields

| Field | Type | Description |
|-------|------|-------------|
| `applicationSuite` | string | Suite name if part of larger product |
| `landingURL` | URL | Human-readable landing page |
| `isBasedOn` | URL/array | Upstream repository if fork |
| `softwareVersion` | string | Latest version number |
| `releaseDate` | date | Latest release date (YYYY-MM-DD) |
| `logo` | path/URL | Logo file (SVG preferred) |
| `categories` | array | Software categories (controlled vocabulary) |
| `usedBy` | array | Testimonial organisations |
| `roadmap` | URL | Public roadmap link |
| `intendedAudience/countries` | array | ISO 3166-1 alpha-2 codes |
| `intendedAudience/scope` | array | Target sectors (controlled vocabulary) |
| `dependsOn/open` | array | Open source dependencies |
| `dependsOn/proprietary` | array | Proprietary dependencies |

---

## Enumerated Values (Controlled Vocabularies)

These are the official publiccode.yml enumerations that our lookup files should align with.

### developmentStatus

| Value | Description |
|-------|-------------|
| `concept` | Just a concept, no actual code yet |
| `development` | Code exists but not ready for end users |
| `beta` | Testing phase (alpha or beta) |
| `stable` | Production-ready, has had public release |
| `obsolete` | No longer maintained, archived |

### softwareType

| Value | Description |
|-------|-------------|
| `standalone/mobile` | Native mobile app |
| `standalone/iot` | IoT device software |
| `standalone/desktop` | Desktop application |
| `standalone/web` | Web application |
| `standalone/backend` | Backend/server application |
| `standalone/other` | Other standalone software |
| `addon` | Plugin, theme, or extension |
| `library` | Library or SDK |
| `configurationFiles` | Configuration/deployment files (Dockerfiles, Ansible, etc.) |

### maintenance/type

| Value | Description |
|-------|-------------|
| `internal` | Maintained by repository owner |
| `contract` | Commercial maintenance contract |
| `community` | Volunteer/community maintained |
| `none` | Not actively maintained |

### platforms

| Value | Description |
|-------|-------------|
| `web` | Browser-based |
| `windows` | Windows desktop |
| `mac` | macOS desktop |
| `linux` | Linux desktop |
| `ios` | iOS mobile |
| `android` | Android mobile |

*Note: Custom values allowed for platforms not in this list*

---

## Categories (Full List)

The `categories` field uses this controlled vocabulary (v0.5.0):

```
accounting
agile-project-management
applicant-tracking
application-development
appointment-scheduling
backup
billing-and-invoicing
blog
budgeting
business-intelligence
business-process-management
cad
call-center-management
cloud-management
collaboration
communications
compliance-management
contact-management
content-management
crm
customer-service-and-support
data-analytics
data-collection
data-visualization
design
design-system
digital-asset-management
digital-citizenship
document-management
donor-management
e-commerce
e-signature
educational-content
email-management
email-marketing
employee-management
enterprise-project-management
enterprise-social-networking
erp
event-management
facility-management
feedback-and-reviews-management
financial-reporting
fleet-management
fundraising
gamification
geographic-information-systems
grant-management
graphic-design
help-desk
hr
ide
identity-management
instant-messaging
integrated-library-system
inventory-management
it-asset-management
it-development
it-management
it-security
it-service-management
knowledge-management
learning-management-system
marketing
mind-mapping
mobile-marketing
mobile-payment
network-management
office
online-booking
online-community
payment-gateway
payroll
predictive-analysis
procurement
productivity-suite
project-collaboration
project-management
property-management
real-estate-management
regulations-and-directives
remote-support
resource-management
sales-management
seo
service-desk
social-media-management
survey
talent-management
task-management
taxes-management
test-management
time-management
time-tracking
translation
video-conferencing
video-editing
visitor-management
voip
warehouse-management
web-collaboration
web-conferencing
website-builder
whistleblowing
workflow-management
other
```

**Total: 97 categories**

---

## Scope (intendedAudience/scope)

The `scope` field indicates the sector or field of application:

```
agriculture
culture
defence
education
emergency-services
employment
energy
environment
finance-and-economic-development
foreign-affairs
government
healthcare
infrastructures
justice
local-authorities
manufacturing
research
science-and-technology
security
society
sport
tourism
transportation
welfare
```

**Total: 24 scopes**

---

## Example: Minimal publiccode.yml

```yaml
publiccodeYmlVersion: "0.5"
name: My Software
url: "https://github.com/org/my-software"
platforms:
  - web
developmentStatus: stable
softwareType: standalone/web
description:
  en:
    shortDescription: A brief description under 150 characters
    longDescription: >
      A longer description of at least 150 characters that explains
      what the software does, who it's for, and why someone would
      want to use it. This helps civil servants evaluate the software.
    features:
      - User authentication
      - Data export
      - API access
legal:
  license: MIT
maintenance:
  type: community
  contacts:
    - name: Jane Developer
      email: jane@example.com
localisation:
  localisationReady: true
  availableLanguages:
    - en
```

## Example: Extended publiccode.yml

```yaml
publiccodeYmlVersion: "0.5"
name: Medusa
applicationSuite: MegaProductivitySuite
url: "https://github.com/org/medusa"
landingURL: "https://medusa.example.com"
isBasedOn: "https://github.com/upstream/original"
softwareVersion: "2.1.0"
releaseDate: "2025-01-15"
logo: img/logo.svg

platforms:
  - web
  - android
  - ios

categories:
  - content-management
  - document-management
  - collaboration

usedBy:
  - Municipality of Oslo
  - Norwegian Red Cross

roadmap: "https://github.com/org/medusa/blob/main/ROADMAP.md"

developmentStatus: stable
softwareType: standalone/web

intendedAudience:
  countries:
    - NO
    - SE
    - DK
  scope:
    - government
    - local-authorities
    - healthcare

description:
  en:
    localisedName: Medusa
    shortDescription: Enterprise document management for public sector
    longDescription: >
      Medusa is a comprehensive document management system designed
      for public administration needs. It supports collaborative
      editing, version control, and compliance with GDPR requirements.
    documentation: "https://docs.medusa.example.com"
    apiDocumentation: "https://api.medusa.example.com/docs"
    features:
      - Document versioning
      - Collaborative editing
      - GDPR compliance tools
      - API integration
      - SSO support
    screenshots:
      - img/screenshot-dashboard.png
      - img/screenshot-editor.png

legal:
  license: EUPL-1.2
  mainCopyrightOwner: Municipality of Oslo

maintenance:
  type: contract
  contractors:
    - name: TechCorp AS
      until: "2026-12-31"
      website: "https://techcorp.no"

localisation:
  localisationReady: true
  availableLanguages:
    - en
    - nb
    - nn
    - sv
    - da

dependsOn:
  open:
    - name: PostgreSQL
      versionMin: "14"
    - name: Redis
      versionMin: "6"
```

---

## Country-Specific Extensions

publiccode.yml supports country-specific sections. For example, Italy uses:

```yaml
it:
  conforme:
    gdpr: true
    misureMinimeSicurezza: true
  ripianoTriennale: true
```

**Norway could define:** A `no:` section for Norwegian-specific metadata like Digdir compliance, Norwegian language requirements, or integration with national services.

---

## Mapping to SovereignSky Schema

| publiccode.yml Field | SovereignSky Equivalent | Notes |
|---------------------|------------------------|-------|
| `name` | `name` | Direct mapping |
| `url` | `codeRepository` | Direct mapping |
| `developmentStatus` | `developmentStatus` | Use same enum values |
| `softwareType` | `softwareType` | Use same enum values |
| `maintenance/type` | `maintenanceType` | Use same enum values |
| `categories` | `categories` | Extend with sovereignty categories |
| `legal/license` | `license` | SPDX identifier |
| `platforms` | `platforms` | Use same values |
| `intendedAudience/scope` | `scope` | Use same values |
| `intendedAudience/countries` | `targetCountries` | ISO codes |
| — | `trustLevel` | SovereignSky-specific |
| — | `vendorLockinRating` | SovereignSky-specific |
| — | `dataResidency` | SovereignSky-specific |
| — | `alternativeTo` | SovereignSky-specific |

---

## Implications for Lookup Files

When creating SovereignSky lookup files, align with publiccode.yml where applicable:

| Lookup File | publiccode.yml Source |
|-------------|----------------------|
| `development-status.json` | Use exact `developmentStatus` values |
| `software-types.json` | Use exact `softwareType` values |
| `maintenance-types.json` | Use exact `maintenance/type` values |
| `categories.json` | Start with publiccode.yml categories, extend as needed |
| `platforms.json` | Use publiccode.yml platforms as base |
| `scopes.json` | Use publiccode.yml scope values |

**SovereignSky-specific lookups** (no publiccode.yml equivalent):
- `trust-levels.json`
- `vendor-lockin-levels.json`
- `data-residency.json`
- `compliance-standards.json`

---

## Resources

- **Official Standard:** https://yml.publiccode.tools
- **GitHub Repository:** https://github.com/publiccodeyml/publiccode.yml
- **Web Editor:** https://publiccode-editor.developers.italia.it/
- **EU OSS Catalogue:** https://code.europa.eu
- **Italian Catalogue:** https://developers.italia.it
- **German Catalogue:** https://opencode.de