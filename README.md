# Gappy - Category & Tagging Engine v1

**T31 - Content Tools / Tagging & Taxonomy**

AI-powered classification engine for Gappy activities (Koto drafts), enabling structured taxonomy for recommendations, filtering, and search.

---

## 📋 Overview

Gappy is an AI-powered "gap-time things-to-do" platform for inbound travelers in Japan. This repository contains the **Category & Tagging Engine v1**, which:

- **Automatically classifies** ActivityDrafts using LLM
- **Assigns structured taxonomy**:
  - Category (Food, Cafe, Nightlife, Culture, etc.)
  - Tags (flexible keywords: "yakitori", "rooftop", "local-only", etc.)
  - Personas (Solo, Couple, Family, Digital Nomad, etc.)
  - Price Band (Free, Budget, Standard, Premium)
  - Seasonality (All Year, Spring, Summer, Rainy Day OK, etc.)
- **Provides admin UI** for editors to review and override AI suggestions
- **Stores both AI suggestions and human-approved final values**

---

## 🏗️ Architecture

### Monorepo Structure

```
gappy-monorepo/
├── apps/
│   └── admin/              # Next.js admin dashboard
│       ├── app/
│       │   ├── (content)/
│       │   │   └── activity-tagging/
│       │   │       ├── page.tsx              # List view
│       │   │       └── [activityDraftId]/
│       │   │           └── page.tsx          # Detail/edit view
│       │   └── api/
│       │       └── activity-tagging/
│       │           ├── route.ts              # GET list
│       │           ├── auto/route.ts         # POST auto-tag
│       │           └── [activityDraftId]/route.ts  # GET/PATCH single
│       └── package.json
│
├── packages/
│   ├── core/               # Core business logic
│   │   └── src/
│   │       └── activityTaggingEngine.ts  # LLM classification engine
│   │
│   ├── db/                 # Prisma database layer
│   │   ├── prisma/
│   │   │   └── schema.prisma             # DB schema
│   │   └── src/
│   │       ├── index.ts                  # Prisma client export
│   │       └── activityTagging.ts        # CRUD helpers
│   │
│   └── ui/                 # Shared UI components
│       └── src/
│           ├── badge.tsx
│           ├── button.tsx
│           └── card.tsx
│
└── package.json            # Root monorepo config
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- PostgreSQL database
- LLM API access (OpenAI, Azure OpenAI, or compatible)

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd Category-Tagging-Engine-t31
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Set up environment variables**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your configuration:

   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/gappy_dev"
   LLM_API_URL="https://api.openai.com/v1/chat/completions"
   LLM_API_KEY="your-api-key"
   LLM_MODEL_NAME="gpt-4"
   ```

4. **Generate Prisma client**

   ```bash
   npm run db:generate
   ```

5. **Push database schema**

   ```bash
   npm run db:push
   ```

   Or use migrations:

   ```bash
   npm run db:migrate
   ```

6. **Start development server**

   ```bash
   npm run dev
   ```

   Admin dashboard will be available at: `http://localhost:3000`

---

## 📦 Database Schema

### Core Models

#### ActivityDraft (from T30)
- Raw "Koto" drafts generated from SourceVenue data
- Contains English/Japanese content (title, descriptions, how-to-enjoy, etc.)
- One-to-one relation with ActivityTagging

#### ActivityTagging (new in T31)
- **Suggested fields**: AI-generated tagging (category, tags, personas, price, seasonality)
- **Final fields**: Editor-approved tagging (overrides AI suggestions)
- **Status**: UNREVIEWED → IN_REVIEW → APPROVED
- **Metadata**: Raw JSON, model name, prompt version, confidence score

#### Master Tables (taxonomy reference)
- CategoryMaster
- PersonaMaster
- PriceBandMaster
- SeasonalityMaster

---

## 🎯 Taxonomy Definition

### Categories (choose 1)
- **FOOD** - Restaurants, dining experiences
- **CAFE** - Coffee shops, tea houses, dessert cafes
- **NIGHTLIFE** - Bars, izakaya, clubs
- **CULTURE** - Museums, temples, traditional experiences
- **SHOPPING** - Retail, markets, specialty shops
- **NATURE** - Parks, gardens, outdoor activities
- **WELLNESS** - Spas, onsen, meditation, yoga
- **FAMILY** - Kid-friendly activities
- **OTHER** - Unique experiences

### Personas (choose 1-3)
- **SOLO** - Solo travelers, independent explorers
- **COUPLE** - Romantic couples
- **FRIENDS** - Friend groups
- **FAMILY_WITH_KIDS** - Families with children
- **DIGITAL_NOMAD** - Remote workers, laptop-friendly
- **ELDERLY_FRIENDLY** - Senior-friendly, accessible

### Price Bands (choose 1)
- **FREE** - No cost (¥0)
- **BUDGET** - ~¥1000-2000
- **STANDARD** - ~¥2000-5000
- **PREMIUM** - ¥5000+

### Seasonality (choose 1-3)
- **ALL_YEAR** - Good all year round
- **SPRING** - Best in spring (cherry blossoms)
- **SUMMER** - Best in summer (festivals, outdoor)
- **AUTUMN** - Best in autumn (fall foliage)
- **WINTER** - Best in winter (snow, illuminations)
- **RAINY_DAY_OK** - Indoor, good even when raining

### Tags (free-text, 3-8 items)
- Short phrases in English (lowercase, hyphen-separated)
- Examples: "yakitori", "rooftop-bar", "local-only", "craft-beer", "specialty-coffee"
- Prefer reusing common tags rather than inventing unique ones

---

## 🔧 API Reference

### POST /api/activity-tagging/auto
Trigger auto-tagging for an ActivityDraft

**Request Body:**
```json
{
  "activityDraftId": "clxxx...",
  "promptVersion": "v1.0",
  "overwriteApproved": false
}
```

**Response:**
```json
{
  "success": true,
  "activityDraftId": "clxxx...",
  "taggingId": "clyy...",
  "message": "Auto-tagging completed successfully"
}
```

### GET /api/activity-tagging/[activityDraftId]
Get full tagging details for editing

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "clyy...",
    "suggestedCategory": "FOOD",
    "suggestedTags": ["yakitori", "local-bar"],
    "finalCategory": "FOOD",
    "finalTags": ["yakitori", "izakaya", "local"],
    "status": "APPROVED",
    "activityDraft": { ... }
  }
}
```

### PATCH /api/activity-tagging/[activityDraftId]
Update editor-approved tagging

**Request Body:**
```json
{
  "finalCategory": "NIGHTLIFE",
  "finalTags": ["yakitori", "izakaya", "local-bar"],
  "finalPersonas": ["SOLO", "COUPLE"],
  "finalPriceBand": "STANDARD",
  "finalSeasonality": ["ALL_YEAR"],
  "status": "APPROVED"
}
```

### GET /api/activity-tagging
List taggings with filtering

**Query Parameters:**
- `status` - Filter by workflow status
- `category` - Filter by category
- `persona` - Filter by persona
- `search` - Search in activity title
- `limit` - Max results (default: 50)
- `offset` - Pagination offset

**Response:**
```json
{
  "success": true,
  "data": [ ... ],
  "total": 123
}
```

---

## 🎨 Admin UI Features

### List View (`/activity-tagging`)
- **Filters**: Status, Category, Persona
- **Search**: By activity title
- **Table columns**: Activity title, venue, category, tags, confidence, status
- **Actions**: Review/edit button for each item
- **Pagination**: Navigate through large datasets

### Detail/Edit View (`/activity-tagging/[activityDraftId]`)
- **Left panel**: Activity preview (title, descriptions, duration, etc.)
- **Right panel**: Tagging editor
  - View AI suggestions vs final values
  - Edit category (dropdown)
  - Edit price band (radio buttons)
  - Edit personas (checkboxes)
  - Edit seasonality (checkboxes)
  - Edit tags (chip input with add/remove)
- **Actions**:
  - Re-run auto-tagging
  - Save draft
  - Save & approve

---

## 🧪 Core Engine (`activityTaggingEngine.ts`)

### Key Functions

#### `generateTaggingForDraft(draft, options)`
End-to-end tagging generation:
1. Build prompt from draft data
2. Call LLM API
3. Parse and validate JSON response
4. Return structured result with confidence score

#### `buildTaggingPrompt(draft)`
Constructs comprehensive prompt with:
- Gappy context and user needs
- Taxonomy definitions (categories, personas, price, seasonality)
- Activity content
- Strict JSON output format instructions
- Anti-hallucination guidelines

#### `parseTaggingJson(raw)`
Validates LLM output:
- Ensures category is from CATEGORY_OPTIONS
- Validates personas, price band, seasonality against allowed values
- Normalizes tags (lowercase, unique)
- Clamps confidence to 0-100

---

## 🗄️ Database Helpers (`activityTagging.ts`)

### Key Functions

#### `autoTagActivityDraft(activityDraftId, options)`
- Fetches ActivityDraft
- Calls LLM to generate tagging
- Upserts ActivityTagging record
- Preserves final* fields if status is APPROVED (unless overwriteApproved=true)

#### `updateActivityTagging(activityDraftId, input)`
- Updates only final* fields (does not touch suggested* fields)
- Allows editors to override AI suggestions
- Updates workflow status

#### `listActivityTaggings(query)`
- Filters by status, category, persona, search
- Joins with ActivityDraft and SourceVenue
- Returns summary items with pagination

#### `getActivityTaggingDetails(activityDraftId)`
- Returns full tagging with draft and venue data
- Used by detail/edit UI

---

## 🔐 Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/gappy_dev` |
| `LLM_API_URL` | LLM endpoint URL | `https://api.openai.com/v1/chat/completions` |
| `LLM_API_KEY` | LLM API authentication key | `sk-...` |
| `LLM_MODEL_NAME` | Model identifier | `gpt-4` |
| `NODE_ENV` | Environment mode | `development` or `production` |

---

## 📝 Scripts

```bash
# Development
npm run dev              # Start all apps in dev mode
npm run dev:admin        # Start admin app only

# Database
npm run db:generate      # Generate Prisma client
npm run db:push          # Push schema to DB (no migrations)
npm run db:migrate       # Create and run migrations
npm run db:studio        # Open Prisma Studio GUI

# Build & Deploy
npm run build            # Build all apps for production
npm run start            # Start production server

# Utilities
npm run lint             # Run TypeScript type checking
npm run clean            # Clean build artifacts
```

---

## 🚦 Workflow

### For Content Editors

1. **Navigate to Tagging Dashboard**
   - Go to `/activity-tagging`
   - View list of all activity taggings

2. **Filter & Search**
   - Filter by status (Unreviewed, In Review, Approved)
   - Filter by category or persona
   - Search by activity title

3. **Review Activity**
   - Click "Review" on any item
   - View activity preview (left panel)
   - View AI suggestions (right panel)

4. **Edit Tagging**
   - Adjust category, tags, personas, price band, seasonality
   - Add/remove tags as needed
   - Use checkboxes for multi-select fields

5. **Save or Approve**
   - Click "Save Draft" to save changes without approving
   - Click "Save & Approve" to mark as final
   - Re-run auto-tagging if needed

### For Developers

1. **Add New Category or Persona**
   - Update constants in `packages/core/src/activityTaggingEngine.ts`
   - Update prompt in `buildTaggingPrompt()`
   - Add to master tables via Prisma Studio or seed script

2. **Customize LLM Prompt**
   - Edit `buildTaggingPrompt()` function
   - Increment `promptVersion`
   - Test with sample ActivityDrafts

3. **Extend Database Schema**
   - Edit `packages/db/prisma/schema.prisma`
   - Run `npm run db:migrate` to create migration
   - Update DB helpers in `activityTagging.ts`

---

## 🧩 Integration Points

### Upstream (T29 → T30)
- **SourceVenue** (T29): Raw venue data from scraping
- **ActivityDraft** (T30): Generated "Koto" drafts from venues

### Downstream (T31 → Future)
- **Recommendation Engine**: Use final* fields for filtering and personalization
- **Search/Browse UI**: Enable category/tag/persona-based browsing
- **Analytics**: Track category distribution, tag popularity, approval rates

---

## 🎯 Future Enhancements

### v1.1 - Tag Suggestions
- Show popular tags as suggestions when editing
- Auto-complete based on existing tag vocabulary

### v1.2 - Bulk Operations
- Bulk auto-tag all unreviewed drafts
- Bulk status updates (In Review → Approved)
- CSV export of taggings

### v1.3 - Analytics Dashboard
- Category distribution charts
- Tag cloud visualization
- Confidence score trends
- Approval rate metrics

### v2.0 - Advanced Features
- Multi-language tagging (Japanese tags)
- Tag synonyms and relationships
- Seasonal tag weights (boost "cherry-blossom" in spring)
- A/B testing for different prompts

---

## 📄 License

Private - Gappy Internal Use Only

---

## 👥 Team

- **Product**: Gappy Core Team
- **Engineering**: Full-stack team
- **Content**: Content editors and taxonomy specialists

---

## 📞 Support

For questions or issues:
- Internal Slack: `#gappy-dev`
- Documentation: Confluence wiki
- Bug reports: Jira board

---

**Built with ❤️ for travelers exploring Japan**
