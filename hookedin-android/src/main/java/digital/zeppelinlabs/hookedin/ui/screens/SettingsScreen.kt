package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.LinkedInAccount
import digital.zeppelinlabs.hookedin.data.api.UpdateProfileRequest
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.data.store.ThemeMode
import digital.zeppelinlabs.hookedin.ui.components.AccountAvatar
import digital.zeppelinlabs.hookedin.ui.components.ErrorBanner
import digital.zeppelinlabs.hookedin.ui.components.StatusPill
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    session: SessionSnapshot,
    repository: HookedInRepository,
    onBack: () -> Unit,
    onSignedOut: () -> Unit,
    onOpenLogin: () -> Unit
) {
    BackHandler(onBack = onBack)

    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var serverUrl by remember(session.serverUrl) { mutableStateOf(session.serverUrl) }
    var name by remember(session.user?.name) { mutableStateOf(session.user?.name.orEmpty()) }
    var niche by remember(session.user?.niche) { mutableStateOf(session.user?.niche.orEmpty()) }
    var tone by remember(session.user?.defaultTone) { mutableStateOf(session.user?.defaultTone ?: "professional") }
    var writingStyle by remember(session.user?.writingStyle) { mutableStateOf(session.user?.writingStyle.orEmpty()) }
    var targetAudience by remember(session.user?.targetAudience) { mutableStateOf(session.user?.targetAudience.orEmpty()) }

    var accounts by remember { mutableStateOf<List<LinkedInAccount>>(emptyList()) }
    var hasGeminiKey by remember { mutableStateOf(false) }
    var geminiKeyInput by remember { mutableStateOf("") }
    var couponCode by remember { mutableStateOf("") }

    var isBusy by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(session.isAuthenticated) {
        if (session.isAuthenticated) {
            repository.refreshProfile()
            repository.getLinkedInAccounts().onSuccess { accounts = it.accounts }
            repository.getApiKeyStatus().onSuccess { hasGeminiKey = it.hasKey }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Settings", style = MaterialTheme.typography.titleLarge) },
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("settings_back_button")) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = stringResource(R.string.cd_back))
                    }
                }
            )
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (errorMessage != null) {
                ErrorBanner(message = errorMessage.orEmpty(), onDismiss = { errorMessage = null })
            }

            // Account card
            SettingsSectionCard("Account & Plan") {
                if (session.isAuthenticated && session.user != null) {
                    val user = session.user
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        AccountAvatar(
                            name = user.name,
                            imageUrl = repository.resolveMediaUrl(user.avatar),
                            size = 48.dp
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(user.name ?: user.email, style = MaterialTheme.typography.titleMedium)
                            Text(user.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        StatusPill(
                            label = (user.subscriptionTier ?: "free").uppercase(),
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    }
                    Text(
                        text = "AI Credits: ${user.creditsRemaining} / ${user.creditsTotal}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedButton(
                        onClick = {
                            scope.launch {
                                repository.signOut()
                                onSignedOut()
                            }
                        },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("settings_sign_out_button")
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(stringResource(R.string.action_sign_out))
                    }
                } else {
                    Text(
                        text = "Using Offline Studio. Sign in to connect your HookedIn backend.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Button(
                        onClick = onOpenLogin,
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                    ) { Text("Connect HookedIn Account") }
                }
            }

            // Theme selector
            SettingsSectionCard("Appearance") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ThemeMode.entries.forEach { mode ->
                        FilterChip(
                            selected = session.themeMode == mode,
                            onClick = { scope.launch { repository.setThemeMode(mode) } },
                            label = { Text(mode.label) },
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("theme_${mode.id}")
                        )
                    }
                }
            }

            // Server URL
            SettingsSectionCard("HookedIn Server") {
                OutlinedTextField(
                    value = serverUrl,
                    onValueChange = { serverUrl = it },
                    label = { Text("Server URL") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("settings_server_url_input")
                )
                FilledTonalButton(
                    onClick = {
                        scope.launch {
                            repository.saveServerUrl(serverUrl)
                            Toast.makeText(context, "Server URL updated", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                ) { Text("Save Server URL") }
            }

            if (session.isAuthenticated) {
                // LinkedIn Accounts
                if (accounts.isNotEmpty()) {
                    SettingsSectionCard("Connected LinkedIn Accounts") {
                        accounts.forEach { acc ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                AccountAvatar(name = acc.name, imageUrl = acc.avatar, size = 34.dp)
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(acc.name ?: "LinkedIn", style = MaterialTheme.typography.titleSmall)
                                    Text(
                                        text = if (acc.isPrimary) "Primary • ${acc.accountType ?: "personal"}" else acc.accountType ?: "personal",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                RadioButton(
                                    selected = session.activeLinkedInAccountId == acc.id,
                                    onClick = { scope.launch { repository.setActiveLinkedInAccount(acc.id) } }
                                )
                            }
                        }
                    }
                }

                // Writing Voice & Profile (strict Zod fields only)
                SettingsSectionCard("Writing Voice Profile") {
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Display Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = niche,
                        onValueChange = { niche = it },
                        label = { Text("Niche") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = targetAudience,
                        onValueChange = { targetAudience = it },
                        label = { Text("Target Audience") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = writingStyle,
                        onValueChange = { writingStyle = it },
                        label = { Text("Writing Style") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Text("Default Tone", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("professional", "conversational", "bold", "storytelling").forEach { t ->
                            FilterChip(
                                selected = tone == t,
                                onClick = { tone = t },
                                label = { Text(t.take(6).replaceFirstChar { it.uppercase() }) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            )
                        }
                    }
                    Button(
                        onClick = {
                            scope.launch {
                                isBusy = true
                                errorMessage = null
                                repository.updateProfile(
                                    UpdateProfileRequest(
                                        name = name.trim().takeIf { it.isNotEmpty() },
                                        niche = niche.trim().takeIf { it.isNotEmpty() },
                                        defaultTone = tone,
                                        targetAudience = targetAudience.trim().takeIf { it.isNotEmpty() },
                                        writingStyle = writingStyle.trim().takeIf { it.isNotEmpty() }
                                    )
                                ).onSuccess {
                                    Toast.makeText(context, "Voice profile saved!", Toast.LENGTH_SHORT).show()
                                }.onFailure { errorMessage = it.message }
                                isBusy = false
                            }
                        },
                        enabled = !isBusy,
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("settings_save_voice_button")
                    ) { Text("Save Voice Profile") }
                }

                // BYOK Gemini API Key (stored encrypted on HookedIn server)
                SettingsSectionCard("Bring Your Own Gemini Key") {
                    StatusPill(
                        label = if (hasGeminiKey) "Key configured on server" else "No key saved",
                        containerColor = if (hasGeminiKey) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = if (hasGeminiKey) MaterialTheme.colorScheme.onSecondaryContainer else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = geminiKeyInput,
                        onValueChange = { geminiKeyInput = it },
                        label = { Text("Gemini API Key") },
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = {
                                if (geminiKeyInput.isBlank()) return@OutlinedButton
                                scope.launch {
                                    isBusy = true
                                    repository.testApiKey(geminiKeyInput)
                                        .onSuccess {
                                            Toast.makeText(
                                                context,
                                                if (it.valid) "Key is valid!" else (it.message ?: "Invalid key"),
                                                Toast.LENGTH_LONG
                                            ).show()
                                        }
                                        .onFailure { errorMessage = it.message }
                                    isBusy = false
                                }
                            },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                        ) { Text("Test") }
                        Button(
                            onClick = {
                                if (geminiKeyInput.isBlank()) return@Button
                                scope.launch {
                                    isBusy = true
                                    repository.saveApiKey(geminiKeyInput)
                                        .onSuccess {
                                            hasGeminiKey = true
                                            geminiKeyInput = ""
                                            Toast.makeText(context, "Key saved securely on server", Toast.LENGTH_SHORT).show()
                                        }
                                        .onFailure { errorMessage = it.message }
                                    isBusy = false
                                }
                            },
                            enabled = !isBusy,
                            modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                        ) { Text("Save Key") }
                    }
                    if (hasGeminiKey) {
                        TextButton(
                            onClick = {
                                scope.launch {
                                    repository.deleteApiKey().onSuccess {
                                        hasGeminiKey = false
                                        Toast.makeText(context, "Key removed", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            modifier = Modifier.align(Alignment.End).heightIn(min = 48.dp)
                        ) { Text("Remove saved key", color = MaterialTheme.colorScheme.error) }
                    }
                }

                // Coupon Redeem
                SettingsSectionCard("Redeem Promo Code") {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = couponCode,
                            onValueChange = { couponCode = it.uppercase() },
                            label = { Text("Coupon code") },
                            singleLine = true,
                            modifier = Modifier.weight(1f).testTag("settings_coupon_input")
                        )
                        Button(
                            onClick = {
                                if (couponCode.isBlank()) return@Button
                                scope.launch {
                                    isBusy = true
                                    repository.redeemCoupon(couponCode)
                                        .onSuccess {
                                            couponCode = ""
                                            Toast.makeText(context, it.message ?: "Coupon redeemed!", Toast.LENGTH_LONG).show()
                                        }
                                        .onFailure { errorMessage = it.message }
                                    isBusy = false
                                }
                            },
                            enabled = !isBusy,
                            modifier = Modifier.heightIn(min = 52.dp)
                        ) { Text("Apply") }
                    }
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun SettingsSectionCard(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(text = title, style = MaterialTheme.typography.titleMedium)
            content()
        }
    }
}
