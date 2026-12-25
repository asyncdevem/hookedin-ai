package digital.zeppelinlabs.hookedin.data.api

import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.data.store.SessionStore
import kotlinx.serialization.json.Json
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.HttpException
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.io.IOException
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

/**
 * Dynamic Retrofit/OkHttp client that injects the current JWT Bearer token
 * and rewrites the request scheme/host/port to match the user's configured HookedIn Server URL.
 */
class ApiClient(initialSnapshot: SessionSnapshot = SessionSnapshot()) {

    val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
        explicitNulls = false
    }

    private val currentBaseUrl = AtomicReference(SessionStore.normalizeServerUrl(initialSnapshot.serverUrl))
    private val currentToken = AtomicReference(initialSnapshot.authToken)

    fun updateSession(serverUrl: String, token: String?) {
        currentBaseUrl.set(SessionStore.normalizeServerUrl(serverUrl))
        currentToken.set(token)
    }

    fun resolveMediaUrl(url: String?): String? {
        if (url.isNullOrBlank()) return null
        if (url.startsWith("http://") || url.startsWith("https://")) return url
        val base = currentBaseUrl.get().trimEnd('/')
        val path = if (url.startsWith("/")) url else "/$url"
        return base + path
    }

    private val dynamicHostAndAuthInterceptor = Interceptor { chain ->
        val original = chain.request()
        val targetBase = currentBaseUrl.get().toHttpUrlOrNull()

        val urlBuilder = original.url.newBuilder()
        if (targetBase != null) {
            urlBuilder.scheme(targetBase.scheme)
            urlBuilder.host(targetBase.host)
            urlBuilder.port(targetBase.port)
            val baseSegments = targetBase.pathSegments.filter { it.isNotEmpty() }
            if (baseSegments.isNotEmpty()) {
                val origSegments = original.url.pathSegments.filter { it.isNotEmpty() }
                // Prepend base path prefix if user hosts HookedIn under a subpath
                val combined = (baseSegments + origSegments).joinToString("/")
                urlBuilder.encodedPath("/$combined")
            }
        }

        val reqBuilder = original.newBuilder().url(urlBuilder.build())
        val token = currentToken.get()
        if (!token.isNullOrBlank() && original.header("Authorization") == null) {
            reqBuilder.header("Authorization", "Bearer $token")
        }
        reqBuilder.header("Accept", "application/json")

        chain.proceed(reqBuilder.build())
    }

    private val okHttpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .addInterceptor(dynamicHostAndAuthInterceptor)
        .addInterceptor(
            HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }
        )
        .build()

    val api: HookedInApi = Retrofit.Builder()
        .baseUrl("https://placeholder.hookedin.local/")
        .client(okHttpClient)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()
        .create(HookedInApi::class.java)

    data class ParsedApiError(
        val statusCode: Int?,
        val message: String,
        val errorCode: String? = null
    )

    fun parseError(throwable: Throwable): ParsedApiError {
        return when (throwable) {
            is HttpException -> {
                val code = throwable.code()
                val rawBody = runCatching { throwable.response()?.errorBody()?.string() }.getOrNull()
                if (!rawBody.isNullOrBlank()) {
                    runCatching {
                        val obj = json.parseToJsonElement(rawBody)
                        val msg = extractStringField(obj, "error")
                            ?: extractStringField(obj, "message")
                            ?: "Request failed ($code)"
                        val errCode = extractStringField(obj, "code")
                        ParsedApiError(code, msg, errCode)
                    }.getOrElse {
                        ParsedApiError(code, "Request failed ($code)")
                    }
                } else {
                    ParsedApiError(code, "Request failed ($code)")
                }
            }
            is IOException -> ParsedApiError(
                null,
                "Cannot reach HookedIn right now. Please check your internet connection."
            )
            else -> ParsedApiError(null, throwable.message ?: "Unexpected error")
        }
    }

    private fun extractStringField(element: kotlinx.serialization.json.JsonElement, key: String): String? {
        val obj = element as? kotlinx.serialization.json.JsonObject ?: return null
        val value = obj[key] ?: return null
        return when (value) {
            is kotlinx.serialization.json.JsonPrimitive -> value.content
            is kotlinx.serialization.json.JsonArray -> {
                value.mapNotNull { item ->
                    (item as? kotlinx.serialization.json.JsonObject)
                        ?.get("message")
                        ?.let { (it as? kotlinx.serialization.json.JsonPrimitive)?.content }
                }.firstOrNull()
            }
            else -> null
        }
    }
}
