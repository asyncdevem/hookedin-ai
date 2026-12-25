package digital.zeppelinlabs.hookedin.data.repository

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import digital.zeppelinlabs.hookedin.data.api.*
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.data.store.SessionStore
import digital.zeppelinlabs.hookedin.data.store.ThemeMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.UUID

class HookedInException(
    override val message: String,
    val statusCode: Int? = null,
    val errorCode: String? = null
) : Exception(message)

class HookedInRepository(
    private val context: Context,
    private val sessionStore: SessionStore,
    private val apiClient: ApiClient
) {

    val sessionFlow: Flow<SessionSnapshot> = sessionStore.sessionFlow
    val offlineDraftsFlow: Flow<List<OfflineDraft>> = sessionStore.offlineDraftsFlow

    fun resolveMediaUrl(url: String?): String? = apiClient.resolveMediaUrl(url)

    fun syncClient(snapshot: SessionSnapshot) {
        apiClient.updateSession(snapshot.serverUrl, snapshot.authToken)
    }

    private suspend fun <T> safeCall(block: suspend () -> T): Result<T> = withContext(Dispatchers.IO) {
        try {
            val snap = sessionStore.getSnapshot()
            apiClient.updateSession(snap.serverUrl, snap.authToken)
            Result.success(block())
        } catch (t: Throwable) {
            val parsed = apiClient.parseError(t)
            Result.failure(HookedInException(parsed.message, parsed.statusCode, parsed.errorCode))
        }
    }

    // ---------- Auth & Session ----------

    suspend fun login(serverUrl: String, email: String, password: String): Result<UserProfile> =
        withContext(Dispatchers.IO) {
            try {
                val normalized = SessionStore.normalizeServerUrl(serverUrl)
                apiClient.updateSession(normalized, null)
                val response = apiClient.api.login(LoginRequest(email.trim(), password))
                val token = response.token
                val user = response.user
                if (!response.success || token.isNullOrBlank() || user == null) {
                    return@withContext Result.failure(
                        HookedInException(response.error ?: "Invalid credentials")
                    )
                }
                sessionStore.saveAuthSession(token, user, normalized)
                apiClient.updateSession(normalized, token)
                // Fetch full profile right away to get voice settings & credits
                val fullProfile = runCatching { apiClient.api.getProfile() }.getOrDefault(user)
                sessionStore.updateUser(fullProfile)
                Result.success(fullProfile)
            } catch (t: Throwable) {
                val parsed = apiClient.parseError(t)
                Result.failure(HookedInException(parsed.message, parsed.statusCode, parsed.errorCode))
            }
        }

    suspend fun signup(
        serverUrl: String,
        name: String?,
        email: String,
        password: String
    ): Result<String> = withContext(Dispatchers.IO) {
        try {
            val normalized = SessionStore.normalizeServerUrl(serverUrl)
            apiClient.updateSession(normalized, null)
            val response = apiClient.api.signup(
                SignupRequest(
                    email = email.trim(),
                    password = password,
                    name = name?.trim()?.takeIf { it.isNotEmpty() }
                )
            )
            if (!response.success) {
                return@withContext Result.failure(
                    HookedInException(response.error ?: "Could not create account")
                )
            }
            Result.success(
                response.message ?: "Account created! Please check your email to verify your account."
            )
        } catch (t: Throwable) {
            val parsed = apiClient.parseError(t)
            Result.failure(HookedInException(parsed.message, parsed.statusCode, parsed.errorCode))
        }
    }

    suspend fun saveServerUrl(url: String) {
        val normalized = SessionStore.normalizeServerUrl(url)
        sessionStore.saveServerUrl(normalized)
        val snap = sessionStore.getSnapshot()
        apiClient.updateSession(normalized, snap.authToken)
    }

    suspend fun enterOfflineMode() = sessionStore.enterOfflineMode()

    suspend fun setThemeMode(mode: ThemeMode) = sessionStore.setThemeMode(mode)

    suspend fun setActiveLinkedInAccount(accountId: String) =
        sessionStore.setActiveLinkedInAccountId(accountId)

    suspend fun signOut() {
        sessionStore.clearSession()
        val snap = sessionStore.getSnapshot()
        apiClient.updateSession(snap.serverUrl, null)
    }

    // ---------- Profile & LinkedIn Accounts ----------

    suspend fun refreshProfile(): Result<UserProfile> = safeCall {
        val profile = apiClient.api.getProfile()
        sessionStore.updateUser(profile)
        profile
    }

    suspend fun updateProfile(request: UpdateProfileRequest): Result<UserProfile> = safeCall {
        val updated = apiClient.api.updateProfile(request)
        sessionStore.updateUser(updated)
        updated
    }

    suspend fun getLinkedInAccounts(): Result<LinkedInAccountsResponse> = safeCall {
        apiClient.api.getLinkedInAccounts()
    }

    // ---------- Posts ----------

    suspend fun getPosts(accountId: String = "all"): Result<List<PostItem>> = safeCall {
        apiClient.api.getPosts(accountId)
    }

    suspend fun getPost(id: String): Result<PostItem> = safeCall {
        apiClient.api.getPost(id)
    }

    suspend fun createPost(request: CreatePostRequest): Result<PostItem> = safeCall {
        apiClient.api.createPost(request)
    }

    suspend fun deletePost(id: String): Result<BasicResponse> = safeCall {
        apiClient.api.deletePost(id)
    }

    // ---------- AI Post Generation ----------

    suspend fun generatePost(request: GeneratePostRequest): Result<GeneratePostResponse> = safeCall {
        val response = apiClient.api.generatePost(request)
        // Update cached credits balance
        val snap = sessionStore.getSnapshot()
        snap.user?.let { current ->
            sessionStore.updateUser(current.copy(creditsRemaining = response.creditsRemaining))
        }
        response
    }

    // ---------- Ideas ----------

    suspend fun getIdeas(status: String = "active"): Result<List<ContentIdea>> = safeCall {
        apiClient.api.getIdeas(status).ideas
    }

    suspend fun createIdea(request: CreateIdeaRequest): Result<ContentIdea> = safeCall {
        apiClient.api.createIdea(request).idea ?: throw HookedInException("Idea was not returned")
    }

    suspend fun deleteIdea(id: String): Result<BasicResponse> = safeCall {
        apiClient.api.deleteIdea(id)
    }

    // ---------- Scheduling ----------

    suspend fun getScheduledPosts(status: String? = null): Result<List<ScheduledPostItem>> = safeCall {
        apiClient.api.getScheduledPosts(status).scheduledPosts
    }

    suspend fun createScheduledPost(request: ScheduleCreateRequest): Result<BasicResponse> = safeCall {
        apiClient.api.createScheduledPost(request)
    }

    suspend fun updateScheduledPost(id: String, request: ScheduleUpdateRequest): Result<BasicResponse> = safeCall {
        apiClient.api.updateScheduledPost(id, request)
    }

    suspend fun deleteScheduledPost(id: String): Result<BasicResponse> = safeCall {
        apiClient.api.deleteScheduledPost(id)
    }

    // ---------- LinkedIn Direct Publishing ----------

    suspend fun publishToLinkedIn(request: LinkedInPublishRequest): Result<LinkedInPublishResponse> = safeCall {
        apiClient.api.publishToLinkedIn(request)
    }

    suspend fun deleteFromLinkedIn(linkedinPostId: String): Result<BasicResponse> = safeCall {
        apiClient.api.deleteFromLinkedIn(LinkedInDeleteRequest(linkedinPostId))
    }

    // ---------- Media Library ----------

    suspend fun getMediaLibrary(type: String? = null, search: String? = null): Result<List<MediaLibraryItem>> = safeCall {
        apiClient.api.getMediaLibrary(type, search).media
    }

    suspend fun uploadMediaFromUri(
        uri: Uri,
        description: String? = null,
        altText: String? = null
    ): Result<MediaLibraryItem> = safeCall {
        val resolver = context.contentResolver
        val mimeType = resolver.getType(uri) ?: "image/jpeg"
        var fileName = "upload_${System.currentTimeMillis()}.jpg"
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0) {
                    val found = cursor.getString(idx)
                    if (!found.isNullOrBlank()) fileName = found
                }
            }
        }
        val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
            ?: throw HookedInException("Could not read selected file")
        if (bytes.size > 10 * 1024 * 1024) {
            throw HookedInException("File must be 10 MB or smaller")
        }
        val requestFile = bytes.toRequestBody(mimeType.toMediaTypeOrNull())
        val part = MultipartBody.Part.createFormData("file", fileName, requestFile)
        val descBody = description?.takeIf { it.isNotBlank() }?.toRequestBody("text/plain".toMediaTypeOrNull())
        val altBody = altText?.takeIf { it.isNotBlank() }?.toRequestBody("text/plain".toMediaTypeOrNull())
        apiClient.api.uploadMedia(part, descBody, altBody, null).media
            ?: throw HookedInException("Upload succeeded without media record")
    }

    suspend fun deleteMedia(id: String): Result<BasicResponse> = safeCall {
        apiClient.api.deleteMedia(id)
    }

    // ---------- OG Assets ----------

    suspend fun analyzeOgAsset(content: String): Result<OgDesignSpec> = safeCall {
        apiClient.api.analyzeOgAsset(OgAnalyzeRequest(content)).design
            ?: throw HookedInException("No design spec returned")
    }

    suspend fun createOgAsset(request: OgCreateRequest): Result<OgAssetInfo> = safeCall {
        apiClient.api.createOgAsset(request).asset
            ?: throw HookedInException("No asset returned")
    }

    // ---------- BYOK Gemini Key & Coupons ----------

    suspend fun getApiKeyStatus(): Result<ApiKeyStatusResponse> = safeCall {
        apiClient.api.getApiKeyStatus()
    }

    suspend fun saveApiKey(apiKey: String): Result<BasicResponse> = safeCall {
        apiClient.api.saveApiKey(SaveApiKeyRequest(apiKey.trim()))
    }

    suspend fun deleteApiKey(): Result<BasicResponse> = safeCall {
        apiClient.api.deleteApiKey()
    }

    suspend fun testApiKey(apiKey: String): Result<TestApiKeyResponse> = safeCall {
        apiClient.api.testApiKey(SaveApiKeyRequest(apiKey.trim()))
    }

    suspend fun redeemCoupon(code: String): Result<RedeemCouponResponse> = safeCall {
        val resp = apiClient.api.redeemCoupon(RedeemCouponRequest(code.trim().uppercase()))
        runCatching { apiClient.api.getProfile() }.onSuccess { sessionStore.updateUser(it) }
        resp
    }

    // ---------- Offline Local Drafts ----------

    suspend fun saveOfflineDraft(title: String, content: String, existingId: String? = null): OfflineDraft {
        val draft = OfflineDraft(
            id = existingId ?: UUID.randomUUID().toString(),
            title = title.ifBlank {
                content.lineSequence().firstOrNull { it.isNotBlank() }?.take(48)?.trim() ?: "Formatted Draft"
            },
            content = content,
            updatedAt = java.time.Instant.now().toString()
        )
        sessionStore.saveOfflineDraft(draft)
        return draft
    }

    suspend fun deleteOfflineDraft(id: String) = sessionStore.deleteOfflineDraft(id)
}
