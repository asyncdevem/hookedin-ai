package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.example.data.api.ApiClient
import com.example.data.repository.HookedInRepository
import com.example.data.store.SessionStore
import com.example.ui.HookedInApp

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
