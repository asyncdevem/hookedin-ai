package digital.zeppelinlabs.hookedin

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import digital.zeppelinlabs.hookedin.data.api.ApiClient
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionStore
import digital.zeppelinlabs.hookedin.ui.HookedInApp

class MainActivity : ComponentActivity() {

    private val sessionStore by lazy { SessionStore(applicationContext) }
    private val apiClient by lazy { ApiClient() }
    private val repository by lazy { HookedInRepository(applicationContext, sessionStore, apiClient) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            HookedInApp(repository = repository)
        }
    }
}
