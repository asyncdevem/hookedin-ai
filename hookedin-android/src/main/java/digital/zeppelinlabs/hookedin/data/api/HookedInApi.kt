package digital.zeppelinlabs.hookedin.data.api

import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.PUT
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query

interface HookedInApi {

    // Auth
    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): LoginResponse

    @POST("api/auth/signup")
    suspend fun signup(@Body request: SignupRequest): SignupResponse

    // User profile & LinkedIn accounts
    @GET("api/user/profile")
    suspend fun getProfile(): UserProfile

    @PUT("api/user/profile")
    suspend fun updateProfile(@Body request: UpdateProfileRequest): UserProfile

    @GET("api/user/linkedin-accounts")
    suspend fun getLinkedInAccounts(): LinkedInAccountsResponse

    // Posts & drafts
    @GET("api/posts")
    suspend fun getPosts(@Query("accountId") accountId: String = "all"): List<PostItem>

    @GET("api/posts/{id}")
    suspend fun getPost(@Path("id") id: String): PostItem

    @POST("api/posts")
    suspend fun createPost(@Body request: CreatePostRequest): PostItem

    @DELETE("api/posts/{id}")
    suspend fun deletePost(@Path("id") id: String): BasicResponse

    // AI Post Generation
    @POST("api/generate")
    suspend fun generatePost(@Body request: GeneratePostRequest): GeneratePostResponse

    // Ideas
    @GET("api/ideas")
    suspend fun getIdeas(@Query("status") status: String = "active"): IdeasListResponse

    @POST("api/ideas")
    suspend fun createIdea(@Body request: CreateIdeaRequest): IdeaResponse

    @DELETE("api/ideas")
    suspend fun deleteIdea(@Query("id") id: String): BasicResponse

    // Schedule
    @GET("api/schedule/list")
    suspend fun getScheduledPosts(@Query("status") status: String? = null): ScheduleListResponse

    @POST("api/schedule/create")
    suspend fun createScheduledPost(@Body request: ScheduleCreateRequest): BasicResponse

    @PATCH("api/schedule/{id}")
    suspend fun updateScheduledPost(
        @Path("id") id: String,
        @Body request: ScheduleUpdateRequest
    ): BasicResponse

    @DELETE("api/schedule/{id}")
    suspend fun deleteScheduledPost(@Path("id") id: String): BasicResponse

    // LinkedIn Direct Publishing
    @POST("api/linkedin/post")
    suspend fun publishToLinkedIn(@Body request: LinkedInPublishRequest): LinkedInPublishResponse

    @POST("api/linkedin/delete")
    suspend fun deleteFromLinkedIn(@Body request: LinkedInDeleteRequest): BasicResponse

    // Media Library
    @GET("api/media/library")
    suspend fun getMediaLibrary(
        @Query("type") type: String? = null,
        @Query("search") search: String? = null
    ): MediaListResponse

    @Multipart
    @POST("api/media/library")
    suspend fun uploadMedia(
        @Part file: MultipartBody.Part,
        @Part("description") description: RequestBody? = null,
        @Part("altText") altText: RequestBody? = null,
        @Part("tags") tags: RequestBody? = null
    ): MediaItemResponse

    @PATCH("api/media/library/{id}")
    suspend fun updateMedia(
        @Path("id") id: String,
        @Body request: UpdateMediaRequest
    ): MediaItemResponse

    @DELETE("api/media/library/{id}")
    suspend fun deleteMedia(@Path("id") id: String): BasicResponse

    // OG Assets
    @POST("api/og-assets/analyze")
    suspend fun analyzeOgAsset(@Body request: OgAnalyzeRequest): OgAnalyzeResponse

    @POST("api/og-assets/create")
    suspend fun createOgAsset(@Body request: OgCreateRequest): OgCreateResponse

    // BYOK Gemini API Key & Coupons
    @GET("api/user/api-key")
    suspend fun getApiKeyStatus(): ApiKeyStatusResponse

    @POST("api/user/api-key")
    suspend fun saveApiKey(@Body request: SaveApiKeyRequest): BasicResponse

    @DELETE("api/user/api-key")
    suspend fun deleteApiKey(): BasicResponse

    @POST("api/user/api-key/test")
    suspend fun testApiKey(@Body request: SaveApiKeyRequest): TestApiKeyResponse

    @POST("api/coupons/redeem")
    suspend fun redeemCoupon(@Body request: RedeemCouponRequest): RedeemCouponResponse
}
