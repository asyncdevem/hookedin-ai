package digital.zeppelinlabs.hookedin.data.api

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// ---------- Auth & User ----------

@Serializable
data class LoginRequest(
    val email: String,
    val password: String
)

@Serializable
data class LoginResponse(
    val success: Boolean = false,
    val user: UserProfile? = null,
    val requiresLinkedIn: Boolean = false,
    val redirectTo: String? = null,
    val token: String? = null,
    val error: String? = null
)

@Serializable
data class SignupRequest(
    val email: String,
    val password: String,
    val name: String? = null
)

@Serializable
data class SignupResponse(
    val success: Boolean = false,
    val message: String? = null,
    val email: String? = null,
    val error: String? = null
)

@Serializable
data class UserProfile(
    val id: String = "",
    val email: String = "",
    val name: String? = null,
    val niche: String? = null,
    val defaultTone: String? = null,
    val personality: String? = null,
    val systemPrompt: String? = null,
    val bio: String? = null,
    val expertise: String? = null,
    val targetAudience: String? = null,
    val writingStyle: String? = null,
    val keyTopics: List<String> = emptyList(),
    val timezone: String? = null,
    val country: String? = null,
    val role: String? = null,
    val avatar: String? = null,
    val linkedinId: String? = null,
    val githubId: String? = null,
    val hasLinkedInAuth: Boolean = false,
    val hasPassword: Boolean = false,
    val emailVerified: Boolean = false,
    val onboardingCompleted: Boolean = false,
    val subscriptionTier: String? = "free",
    val subscriptionStatus: String? = null,
    val creditsRemaining: Int = 0,
    val creditsTotal: Int = 0,
    val creditsResetDate: String? = null,
    val isPaid: Boolean = false
)

/**
 * STRICT Zod schema on PUT /api/user/profile — only include allowed fields!
 */
@Serializable
data class UpdateProfileRequest(
    val name: String? = null,
    val niche: String? = null,
    val defaultTone: String? = null,
    val personality: String? = null,
    val systemPrompt: String? = null,
    val bio: String? = null,
    val expertise: String? = null,
    val targetAudience: String? = null,
    val writingStyle: String? = null,
    val keyTopics: List<String>? = null,
    val timezone: String? = null,
    val country: String? = null,
    val onboardingCompleted: Boolean? = null
)

@Serializable
data class LinkedInAccount(
    val id: String = "",
    val linkedinId: String? = null,
    val name: String? = null,
    val email: String? = null,
    val avatar: String? = null,
    val isPrimary: Boolean = false,
    val isActive: Boolean = true,
    val accountType: String? = "personal",
    val createdAt: String? = null
)

@Serializable
data class AccountLimit(
    val current: Int = 0,
    val max: Int = 1,
    val tier: String? = "free",
    val canAddMore: Boolean = false
)

@Serializable
data class LinkedInAccountsResponse(
    val accounts: List<LinkedInAccount> = emptyList(),
    val limit: AccountLimit? = null
)

// ---------- Posts & Drafts ----------

@Serializable
data class PostItem(
    val id: String = "",
    val source: String = "draft", // "draft" or "scheduled"
    val title: String? = null,
    val rawContent: String? = null,
    val formattedContent: String? = null,
    val postType: String? = null,
    val tone: String? = null,
    val status: String? = null,
    val scheduledFor: String? = null,
    val linkedinPostId: String? = null,
    val errorMessage: String? = null,
    val hasMedia: Boolean = false,
    val mediaUrl: String? = null,
    val mediaType: String? = null,
    val mediaTitle: String? = null,
    val mediaDescription: String? = null,
    val mediaThumbnail: String? = null,
    val linkedInAccountId: String? = null,
    val createdAt: String? = null,
    val updatedAt: String? = null
) {
    val displayContent: String
        get() = (formattedContent?.takeIf { it.isNotBlank() } ?: rawContent.orEmpty())

    val displayTitle: String
        get() {
            if (!title.isNullOrBlank()) return title
            val firstLine = displayContent.lineSequence().firstOrNull { it.isNotBlank() }?.trim().orEmpty()
            return if (firstLine.length > 52) firstLine.take(52) + "…" else firstLine.ifBlank { "Untitled Post" }
        }
}

@Serializable
data class CreatePostRequest(
    val title: String? = null,
    val rawContent: String,
    val formattedContent: String,
    val postType: String? = "educational",
    val tone: String? = "professional",
    val linkedInAccountId: String? = null,
    val hasMedia: Boolean = false,
    val mediaType: String? = null,
    val mediaUrl: String? = null,
    val mediaTitle: String? = null,
    val mediaDescription: String? = null,
    val mediaThumbnail: String? = null
)

// ---------- AI Generation ----------

@Serializable
data class GeneratePostRequest(
    val topic: String,
    val postType: String, // educational|story|opinion|hook-based
    val tone: String,     // professional|conversational|bold|storytelling
    val length: String    // short|medium|long
)

@Serializable
data class GeneratePostResponse(
    val rawContent: String = "",
    val formattedContent: String = "",
    val creditsUsed: Int = 0,
    val creditsRemaining: Int = 0
)

// ---------- Ideas (snake_case from Prisma!) ----------

@Serializable
data class ContentIdea(
    val id: String = "",
    val topic: String = "",
    val notes: String? = null,
    val tags: List<String> = emptyList(),
    val priority: String = "medium",
    val status: String = "active",
    @SerialName("scheduled_for") val scheduledFor: String? = null,
    @SerialName("generated_post_id") val generatedPostId: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("updated_at") val updatedAt: String? = null
)

@Serializable
data class IdeasListResponse(
    val ideas: List<ContentIdea> = emptyList()
)

@Serializable
data class IdeaResponse(
    val idea: ContentIdea? = null
)

@Serializable
data class CreateIdeaRequest(
    val topic: String,
    val notes: String? = null,
    val tags: List<String> = emptyList(),
    val priority: String = "medium",
    val scheduledFor: String? = null
)

// ---------- Schedule ----------

@Serializable
data class ScheduledPostItem(
    val id: String = "",
    val postContent: String = "",
    val scheduledFor: String = "",
    val status: String = "pending",
    val postAsPage: Boolean = false,
    val organizationName: String? = null,
    val hasMedia: Boolean = false,
    val mediaType: String? = null,
    val mediaUrl: String? = null,
    val mediaTitle: String? = null,
    val linkedinPostId: String? = null,
    val errorMessage: String? = null,
    val createdAt: String? = null,
    val qstashMessageId: String? = null
)

@Serializable
data class ScheduleListResponse(
    val success: Boolean = false,
    val scheduledPosts: List<ScheduledPostItem> = emptyList(),
    val count: Int = 0
)

@Serializable
data class ScheduleCreateRequest(
    val postContent: String,
    val scheduledFor: String, // MUST be YYYY-MM-DDTHH:MM:SS in local timezone!
    val linkedInAccountId: String? = null,
    val hasMedia: Boolean = false,
    val mediaType: String? = null,
    val mediaUrl: String? = null,
    val mediaTitle: String? = null,
    val mediaDescription: String? = null,
    val mediaThumbnail: String? = null
)

@Serializable
data class ScheduleUpdateRequest(
    val postContent: String? = null,
    val scheduledFor: String? = null,
    val hasMedia: Boolean? = null,
    val mediaType: String? = null,
    val mediaUrl: String? = null,
    val mediaTitle: String? = null,
    val mediaDescription: String? = null
)

// ---------- LinkedIn Direct Publishing ----------

@Serializable
data class LinkedInMediaPayload(
    val type: String,
    val url: String,
    val title: String? = null,
    val description: String? = null
)

@Serializable
data class LinkedInPublishRequest(
    val content: String,
    val visibility: String = "PUBLIC",
    val linkedInAccountId: String? = null,
    val media: LinkedInMediaPayload? = null
)

@Serializable
data class LinkedInPublishResponse(
    val success: Boolean = false,
    val postId: String? = null,
    val accountName: String? = null,
    val message: String? = null
)

@Serializable
data class LinkedInDeleteRequest(
    val linkedinPostId: String
)

// ---------- Media Library (snake_case columns) ----------

@Serializable
data class MediaLibraryItem(
    val id: String = "",
    @SerialName("file_name") val fileName: String = "",
    @SerialName("file_type") val fileType: String = "image",
    @SerialName("file_size") val fileSize: Long = 0L,
    @SerialName("file_url") val fileUrl: String = "",
    @SerialName("mime_type") val mimeType: String? = null,
    val width: Int? = null,
    val height: Int? = null,
    @SerialName("thumbnail_url") val thumbnailUrl: String? = null,
    val description: String? = null,
    @SerialName("alt_text") val altText: String? = null,
    val tags: List<String> = emptyList(),
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class MediaListResponse(
    val media: List<MediaLibraryItem> = emptyList(),
    val total: Int = 0,
    val limit: Int = 50,
    val offset: Int = 0,
    val hasMore: Boolean = false
)

@Serializable
data class MediaItemResponse(
    val media: MediaLibraryItem? = null
)

@Serializable
data class UpdateMediaRequest(
    val description: String? = null,
    val altText: String? = null,
    val tags: List<String>? = null
)

// ---------- OG Assets ----------

@Serializable
data class OgAnalyzeRequest(
    val content: String
)

@Serializable
data class OgDesignSpec(
    val template: String = "bold_statement",
    val headline: String = "",
    val subtitle: String? = null,
    val category: String? = null,
    val alignment: String = "left",
    val color: String = "#0A66C2",
    val items: List<String> = emptyList(),
    val leftText: String? = null,
    val rightText: String? = null
)

@Serializable
data class OgAnalyzeResponse(
    val success: Boolean = false,
    val design: OgDesignSpec? = null
)

@Serializable
data class OgCreateRequest(
    val postId: String? = null,
    val scheduledPostId: String? = null,
    val content: String
)

@Serializable
data class OgAssetInfo(
    val id: String = "",
    val imageUrl: String = "",
    val templateType: String? = null,
    val fileSize: Long = 0L,
    val width: Int = 1200,
    val height: Int = 628,
    val createdAt: String? = null
)

@Serializable
data class OgCreateResponse(
    val success: Boolean = false,
    val asset: OgAssetInfo? = null
)

// ---------- BYOK Gemini API Key & Coupons ----------

@Serializable
data class ApiKeyInfo(
    val id: String = "",
    val provider: String = "gemini",
    @SerialName("created_at") val createdAt: String? = null
)

@Serializable
data class ApiKeyStatusResponse(
    val hasKey: Boolean = false,
    val apiKey: ApiKeyInfo? = null
)

@Serializable
data class SaveApiKeyRequest(
    val apiKey: String
)

@Serializable
data class TestApiKeyResponse(
    val valid: Boolean = false,
    val message: String? = null
)

@Serializable
data class RedeemCouponRequest(
    val code: String
)

@Serializable
data class RedeemedSubscription(
    val tier: String? = null,
    val status: String? = null,
    val endsAt: String? = null,
    val credits: Int = 0
)

@Serializable
data class RedeemCouponResponse(
    val success: Boolean = false,
    val message: String? = null,
    val subscription: RedeemedSubscription? = null
)

@Serializable
data class BasicResponse(
    val success: Boolean = false,
    val message: String? = null,
    val warning: String? = null,
    val error: String? = null
)

// ---------- Offline Local Formatter Draft ----------

@Serializable
data class OfflineDraft(
    val id: String,
    val title: String,
    val content: String,
    val updatedAt: String
)
