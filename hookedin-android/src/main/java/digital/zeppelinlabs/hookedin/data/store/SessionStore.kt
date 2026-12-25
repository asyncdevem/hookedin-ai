package digital.zeppelinlabs.hookedin.data.store

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import digital.zeppelinlabs.hookedin.data.api.OfflineDraft
import digital.zeppelinlabs.hookedin.data.api.UserProfile
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

private val Context.dataStore by preferencesDataStore(name = "hookedin_companion_prefs")

enum class ThemeMode(val id: String, val label: String) {
    SYSTEM("system", "System"),
    LIGHT("light", "Light"),
    DARK("dark", "Dark")
}

data class SessionSnapshot(
    val serverUrl: String = DEFAULT_SERVER_URL,
    val authToken: String? = null,
    val user: UserProfile? = null,
    val activeLinkedInAccountId: String = "all",
    val themeMode: ThemeMode = ThemeMode.LIGHT,
    val offlineModeChosen: Boolean = false
) {
    val isAuthenticated: Boolean get() = !authToken.isNullOrBlank() && user != null

    companion object {
        const val DEFAULT_SERVER_URL = "https://ais-pre-usv7pulnwlr37qgdzzjtxx-769457617366.asia-east1.run.app"
    }
}

class SessionStore(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private object Keys {
        val SERVER_URL = stringPreferencesKey("server_url")
        val AUTH_TOKEN = stringPreferencesKey("auth_token")
        val USER_JSON = stringPreferencesKey("user_json")
        val ACTIVE_ACCOUNT_ID = stringPreferencesKey("active_linkedin_account_id")
        val THEME_MODE = stringPreferencesKey("theme_mode")
        val OFFLINE_MODE_CHOSEN = booleanPreferencesKey("offline_mode_chosen")
        val OFFLINE_DRAFTS = stringPreferencesKey("offline_drafts_json")
    }

    val sessionFlow: Flow<SessionSnapshot> = context.dataStore.data.map { prefs ->
        val rawUser = prefs[Keys.USER_JSON]
        val user = if (!rawUser.isNullOrBlank()) {
            runCatching { json.decodeFromString<UserProfile>(rawUser) }.getOrNull()
        } else null
        val themeStr = prefs[Keys.THEME_MODE] ?: ThemeMode.LIGHT.id
        val theme = ThemeMode.entries.firstOrNull { it.id == themeStr } ?: ThemeMode.LIGHT

        SessionSnapshot(
            serverUrl = normalizeServerUrl(prefs[Keys.SERVER_URL] ?: SessionSnapshot.DEFAULT_SERVER_URL),
            authToken = prefs[Keys.AUTH_TOKEN],
            user = user,
            activeLinkedInAccountId = prefs[Keys.ACTIVE_ACCOUNT_ID] ?: "all",
            themeMode = theme,
            offlineModeChosen = prefs[Keys.OFFLINE_MODE_CHOSEN] ?: false
        )
    }

    val offlineDraftsFlow: Flow<List<OfflineDraft>> = context.dataStore.data.map { prefs ->
        val raw = prefs[Keys.OFFLINE_DRAFTS]
        if (raw.isNullOrBlank()) emptyList()
        else runCatching { json.decodeFromString<List<OfflineDraft>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun getSnapshot(): SessionSnapshot = sessionFlow.first()

    suspend fun saveServerUrl(url: String) {
        context.dataStore.edit { prefs ->
            prefs[Keys.SERVER_URL] = normalizeServerUrl(url)
        }
    }

    suspend fun saveAuthSession(token: String, user: UserProfile, serverUrl: String? = null) {
        context.dataStore.edit { prefs ->
            if (!serverUrl.isNullOrBlank()) {
                prefs[Keys.SERVER_URL] = normalizeServerUrl(serverUrl)
            }
            prefs[Keys.AUTH_TOKEN] = token
            prefs[Keys.USER_JSON] = json.encodeToString(user)
            prefs[Keys.OFFLINE_MODE_CHOSEN] = false
        }
    }

    suspend fun updateUser(user: UserProfile) {
        context.dataStore.edit { prefs ->
            prefs[Keys.USER_JSON] = json.encodeToString(user)
        }
    }

    suspend fun setActiveLinkedInAccountId(accountId: String) {
        context.dataStore.edit { prefs ->
            prefs[Keys.ACTIVE_ACCOUNT_ID] = accountId
        }
    }

    suspend fun setThemeMode(mode: ThemeMode) {
        context.dataStore.edit { prefs ->
            prefs[Keys.THEME_MODE] = mode.id
        }
    }

    suspend fun enterOfflineMode() {
        context.dataStore.edit { prefs ->
            prefs[Keys.OFFLINE_MODE_CHOSEN] = true
        }
    }

    suspend fun clearSession() {
        context.dataStore.edit { prefs ->
            prefs.remove(Keys.AUTH_TOKEN)
            prefs.remove(Keys.USER_JSON)
            prefs[Keys.ACTIVE_ACCOUNT_ID] = "all"
            prefs[Keys.OFFLINE_MODE_CHOSEN] = false
        }
    }

    suspend fun saveOfflineDraft(draft: OfflineDraft) {
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.OFFLINE_DRAFTS]?.let {
                runCatching { json.decodeFromString<List<OfflineDraft>>(it) }.getOrDefault(emptyList())
            } ?: emptyList()
            val updated = listOf(draft) + current.filterNot { it.id == draft.id }
            prefs[Keys.OFFLINE_DRAFTS] = json.encodeToString(updated.take(50))
        }
    }

    suspend fun deleteOfflineDraft(id: String) {
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.OFFLINE_DRAFTS]?.let {
                runCatching { json.decodeFromString<List<OfflineDraft>>(it) }.getOrDefault(emptyList())
            } ?: emptyList()
            prefs[Keys.OFFLINE_DRAFTS] = json.encodeToString(current.filterNot { it.id == id })
        }
    }

    companion object {
        fun normalizeServerUrl(raw: String): String {
            val trimmed = raw.trim().trimEnd('/')
            if (trimmed.isEmpty()) return SessionSnapshot.DEFAULT_SERVER_URL
            val withScheme = if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                trimmed
            } else {
                "https://$trimmed"
            }
            return withScheme.trimEnd('/')
        }
    }
}
