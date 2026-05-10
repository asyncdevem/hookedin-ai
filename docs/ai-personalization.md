# AI Personalization System

## Overview

HookedIn's AI Personalization System allows users to customize how AI generates LinkedIn content based on their unique voice, expertise, and target audience. This creates authentic, on-brand content that resonates with each user's specific audience.

## Features

### 1. Content Personality Types

Users can choose from 6 distinct personality types that shape their content style:

| Personality | Description | Best For |
|------------|-------------|----------|
| **Thought Leader** | Share insights and industry expertise | Executives, consultants, industry experts |
| **Storyteller** | Engage through personal narratives | Coaches, authors, personal brands |
| **Educator** | Teach and explain concepts clearly | Trainers, teachers, technical experts |
| **Motivator** | Inspire and encourage others | Life coaches, fitness trainers, speakers |
| **Analyst** | Data-driven and analytical approach | Data scientists, researchers, analysts |
| **Innovator** | Focus on new ideas and trends | Entrepreneurs, tech leaders, futurists |

### 2. Profile-Based Personalization

Users can provide detailed information that AI uses to generate personalized content:

- **Professional Bio**: Background, experience, and what they do
- **Primary Niche**: Main industry or topic area (Tech, Marketing, Sales, etc.)
- **Areas of Expertise**: Specific skills and knowledge domains
- **Target Audience**: Who they want to reach with their content
- **Writing Style Preferences**: Tone, structure, and stylistic preferences
- **Key Topics**: Main themes and subjects they want to cover

### 3. Custom System Prompts

Advanced users can create custom system prompts that provide detailed instructions to the AI:

- **Auto-Generation**: Click "Generate from Profile" to create a prompt from profile data
- **Manual Editing**: Write custom prompts for precise control
- **Persistent Context**: System prompt is used for all content generation

## How It Works

### User Flow

1. **Setup Profile** (Settings → Profile Tab)
   - Enter name, bio, niche, expertise, target audience
   - This information helps AI understand the user's background

2. **Choose Personality** (Settings → AI Preferences Tab)
   - Select one of 6 personality types
   - Defines the overall content approach

3. **Customize Style** (Settings → AI Preferences Tab)
   - Describe writing style preferences
   - List key topics to cover
   - Optionally create custom system prompt

4. **Generate Content** (Dashboard → Generate)
   - AI uses all personalization settings automatically
   - Content reflects user's unique voice and style

### Technical Implementation

#### Database Schema

```sql
-- User table fields for personalization
ALTER TABLE users ADD COLUMN personality VARCHAR(50);
ALTER TABLE users ADD COLUMN systemPrompt TEXT;
ALTER TABLE users ADD COLUMN bio TEXT;
ALTER TABLE users ADD COLUMN expertise TEXT;
ALTER TABLE users ADD COLUMN targetAudience TEXT;
ALTER TABLE users ADD COLUMN writingStyle TEXT;
ALTER TABLE users ADD COLUMN keyTopics TEXT;
```

#### API Flow

```typescript
// 1. User submits generation request
POST /api/generate
{
  topic: "AI in healthcare",
  postType: "educational",
  tone: "professional",
  length: "medium"
}

// 2. API fetches user profile with personalization data
const user = await prisma.user.findUnique({
  where: { id: userId },
  select: {
    personality: true,
    systemPrompt: true,
    bio: true,
    expertise: true,
    targetAudience: true,
    writingStyle: true,
    keyTopics: true,
    // ... other fields
  }
});

// 3. Build generation params with personalization
const generationParams = {
  topic,
  postType,
  tone,
  length,
  niche: user.niche,
  personalization: {
    personality: user.personality,
    systemPrompt: user.systemPrompt,
    bio: user.bio,
    expertise: user.expertise,
    targetAudience: user.targetAudience,
    writingStyle: user.writingStyle,
    keyTopics: user.keyTopics,
  }
};

// 4. AI generator builds personalized prompt
const prompt = buildPrompt(generationParams);
// Includes user's identity, style, and preferences

// 5. Generate content with Gemini API
const content = await generatePost(apiKey, generationParams);
```

#### Prompt Construction

The AI generator builds prompts in this order:

1. **Base Instructions**: Post type, tone, length requirements
2. **Personalized Context**: 
   - Custom system prompt (if provided), OR
   - Auto-generated context from profile fields
3. **Formatting Guidelines**: Bold text, emojis, hashtags
4. **Authenticity Reminder**: "Write in YOUR authentic voice"

Example personalized prompt section:

```
Your Identity & Style:
You are a thought leader who shares insights and industry expertise
Background: 10+ years in AI/ML, currently leading AI initiatives at a Fortune 500 company
Expertise: Machine Learning, Natural Language Processing, AI Ethics
Target Audience: Tech professionals, Data scientists, AI enthusiasts
Writing Style: I prefer analytical posts with real-world examples and data points
Key Topics: AI applications, ML best practices, ethical AI, industry trends

[... rest of prompt ...]
```

## User Interface

### Settings Page Structure

The settings page uses a tabbed interface:

#### Tab 1: Profile
- Full Name
- Professional Bio (textarea)
- Primary Niche (dropdown)
- Default Tone (dropdown)
- Areas of Expertise (text input)
- Target Audience (text input)

#### Tab 2: AI Preferences
- **Content Personality** (6 cards to choose from)
- **Writing Style Preferences** (textarea)
- **Key Topics & Themes** (textarea)
- **Custom System Prompt** (textarea with "Generate from Profile" button)

#### Tab 3: API Key
- Gemini API key management
- Status indicator
- Test and save functionality

### Visual Design

- **Color Scheme**: Matches HookedIn brand (teal #22AEAF, purple #2B2B6F)
- **Icons**: Lucide React icons for visual clarity
- **Responsive**: Works on desktop and mobile
- **Dark Mode**: Full dark mode support

## Benefits

### For Users

1. **Authentic Voice**: Content sounds like them, not generic AI
2. **Time Savings**: No need to heavily edit AI-generated content
3. **Consistency**: All posts maintain their personal brand
4. **Flexibility**: Can adjust settings as their brand evolves
5. **Control**: From simple personality selection to advanced custom prompts

### For HookedIn

1. **Differentiation**: Unique feature competitors don't have
2. **User Retention**: Personalized content keeps users engaged
3. **Upgrade Incentive**: Advanced personalization for paid tiers
4. **Quality Content**: Better AI output = happier users
5. **Reduced Support**: Less "AI doesn't sound like me" complaints

## Best Practices

### For Users

1. **Start Simple**: Choose a personality type first, customize later
2. **Be Specific**: Detailed profile = better AI output
3. **Iterate**: Try different settings to find what works
4. **Use Examples**: In writing style, give examples of what you like
5. **Update Regularly**: Refresh settings as your brand evolves

### For Developers

1. **Validate Input**: Sanitize all user-provided text
2. **Token Limits**: Monitor prompt length (system prompt + base prompt)
3. **Fallback Logic**: Handle missing personalization gracefully
4. **Performance**: Cache user settings to reduce DB queries
5. **Testing**: Test with various personalization combinations

## Future Enhancements

### Phase 1 (Current)
- ✅ Basic personality types
- ✅ Profile-based personalization
- ✅ Custom system prompts
- ✅ Auto-generate prompt from profile

### Phase 2 (Next)
- [ ] Example posts library (users upload their best posts)
- [ ] AI learns from user's past posts
- [ ] A/B testing different personalization settings
- [ ] Tone analysis of generated content

### Phase 3 (Future)
- [ ] Voice cloning (analyze user's writing style automatically)
- [ ] Multi-persona support (different voices for different topics)
- [ ] Team brand voice (shared personalization for teams)
- [ ] Industry-specific templates with personalization

## Migration Guide

### Applying Database Changes

```bash
# Run the migration
npx prisma db push

# Regenerate Prisma client
npx prisma generate

# Verify changes
npx prisma studio
```

### Updating Existing Users

```sql
-- Set default personality for existing users based on niche
UPDATE users 
SET personality = CASE 
  WHEN niche IN ('Tech', 'Finance') THEN 'analyst'
  WHEN niche IN ('Marketing', 'Sales') THEN 'thought_leader'
  WHEN niche IN ('Leadership', 'Entrepreneurship') THEN 'innovator'
  ELSE 'educator'
END
WHERE personality IS NULL;

-- Generate basic system prompts for users with niche
UPDATE users
SET systemPrompt = CONCAT('You are a ', LOWER(niche), ' professional creating LinkedIn content.')
WHERE systemPrompt IS NULL AND niche IS NOT NULL;
```

## Troubleshooting

### Issue: AI ignores personalization

**Solution**: Check that:
1. User has filled out profile fields
2. System prompt is being passed to AI generator
3. Prompt isn't too long (token limit)

### Issue: Generated content doesn't match style

**Solution**: 
1. Ask user to be more specific in writing style field
2. Suggest using custom system prompt
3. Provide examples of desired output

### Issue: System prompt too long

**Solution**:
1. Implement prompt length validation (max 1000 chars)
2. Show character count in UI
3. Provide guidance on concise prompts

## Analytics to Track

- Personalization adoption rate (% users who customize)
- Most popular personality types
- Correlation between personalization and user retention
- Average system prompt length
- Feature usage by subscription tier

## Security Considerations

1. **Input Sanitization**: All user text is sanitized before storage
2. **Prompt Injection**: System prompts are validated to prevent injection attacks
3. **Rate Limiting**: Prevent abuse of generation API
4. **Data Privacy**: Personalization data is user-specific and private

## API Reference

### Update User Profile

```typescript
PUT /api/user/profile
Authorization: Bearer <token>

{
  name: string,
  bio?: string,
  niche?: string,
  expertise?: string,
  targetAudience?: string,
  personality?: string,
  systemPrompt?: string,
  writingStyle?: string,
  keyTopics?: string
}
```

### Generate Personalized Content

```typescript
POST /api/generate
Authorization: Bearer <token>

{
  topic: string,
  postType: 'educational' | 'story' | 'opinion' | 'hook-based',
  tone: 'professional' | 'conversational' | 'bold' | 'storytelling',
  length: 'short' | 'medium' | 'long'
}

// Personalization is automatically applied from user profile
```

---

**Last Updated**: May 11, 2026  
**Version**: 1.0  
**Status**: ✅ Implemented and Ready for Testing
