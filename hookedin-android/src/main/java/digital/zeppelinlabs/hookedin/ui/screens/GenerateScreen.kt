package digital.zeppelinlabs.hookedin.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.*
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.*
import digital.zeppelinlabs.hookedin.util.DateTimeUtils
import digital.zeppelinlabs.hookedin.util.FormattingEngine
import digital.zeppelinlabs.hookedin.util.ShareUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GenerateScreen(
    prefillTopic: String?,
    session: SessionSnapshot,
    repository: HookedInRepository,
    onOpenFormat: (String) -> Unit,
    onOpenTemplates: (String) -> Unit,
    onOpenLogin: () -> Unit,
    onPostSaved: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var topic by remember(prefillTopic) { mutableStateOf(prefillTopic.orEmpty()) }
    var postType by remember { mutableStateOf("educational") }
    var tone by remember { mutableStateOf(session.user?.defaultTone ?: "professional") }
    var length by remember { mutableStateOf("medium") }

    var rawContent by remember { mutableStateOf("") }
    var formattedContent by remember { mutableStateOf("") }
    var showRaw by remember { mutableStateOf(false) }

    var isGenerating by remember { mutableStateOf(false) }
    var isActionBusy by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

    var accounts by remember { mutableStateOf<List<LinkedInAccount>>(emptyList()) }
    var showScheduleDialog by remember { mutableStateOf(false) }
    var showPublishDialog by remember { mutableStateOf(false) }

    LaunchedEffect(session.isAuthenticated) {
        if (session.isAuthenticated) {
            repository.getLinkedInAccounts().onSuccess { accounts = it.accounts }
        }
    }

    val activeContent = if (showRaw) rawContent else formattedContent

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("AI Studio", style = MaterialTheme.typography.headlineLarge)
                        Text(
                            text = "Generate & publish LinkedIn posts",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    if (session.isAuthenticated) {
                        StatusPill(
                            label = "${session.user?.creditsRemaining ?: 0} credits",
                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.padding(end = 12.dp)
                        )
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
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (!session.isAuthenticated) {
                EmptyStateCard(
                    icon = Icons.Rounded.AutoAwesome,
                    title = "Sign in to use AI Studio",
                    subtitle = "Connect your HookedIn account to generate posts with your personal writing voice and Gemini key.",
                    actionLabel = "Sign in",
                    onAction = onOpenLogin,
                    illustrationRes = R.drawable.img_ai_studio
                )
                return@Column
            }

            if (errorMessage != null) {
                ErrorBanner(message = errorMessage.orEmpty(), onDismiss = { errorMessage = null })
            }
            if (statusMessage != null) {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.secondaryContainer,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Outlined.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.onSecondaryContainer)
                        Text(statusMessage.orEmpty(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSecondaryContainer, modifier = Modifier.weight(1f))
                    }
                }
            }

            Surface(
                shape = MaterialTheme.shapes.large,
                color = MaterialTheme.colorScheme.surface,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedTextField(
                        value = topic,
                        onValueChange = { topic = it },
                        label = { Text("What do you want to write about?") },
                        placeholder = { Text("e.g., 3 lessons from shipping our mobile app in 30 days") },
                        minLines = 3,
                        maxLines = 5,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("generate_topic_input")
                    )

                    Text("Post Type", style = MaterialTheme.typography.labelLarge)
                    val postTypes = listOf(
                        "educational" to "Educational",
                        "story" to "Story",
                        "opinion" to "Opinion",
                        "hook-based" to "Hook-based"
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(postTypes, key = { it.first }) { (id, label) ->
                            FilterChip(
                                selected = postType == id,
                                onClick = { postType = id },
                                label = { Text(label) },
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("post_type_$id")
                            )
                        }
                    }

                    Text("Tone", style = MaterialTheme.typography.labelLarge)
                    val tones = listOf(
                        "professional" to "Professional",
                        "conversational" to "Conversational",
                        "bold" to "Bold",
                        "storytelling" to "Storytelling"
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(tones, key = { it.first }) { (id, label) ->
                            FilterChip(
                                selected = tone == id,
                                onClick = { tone = id },
                                label = { Text(label) },
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("tone_$id")
                            )
                        }
                    }

                    Text("Length", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("short" to "Short", "medium" to "Medium", "long" to "Long").forEach { (id, label) ->
                            FilterChip(
                                selected = length == id,
                                onClick = { length = id },
                                label = { Text(label) },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 48.dp)
                                    .testTag("length_$id")
                            )
                        }
                    }

                    Button(
                        onClick = {
                            if (topic.isBlank()) {
                                errorMessage = "Enter a topic first."
                                return@Button
                            }
                            scope.launch {
                                isGenerating = true
                                errorMessage = null
                                statusMessage = null
                                repository.generatePost(
                                    GeneratePostRequest(
                                        topic = topic.trim(),
                                        postType = postType,
                                        tone = tone,
                                        length = length
                                    )
                                ).onSuccess { resp ->
                                    rawContent = resp.rawContent
                                    formattedContent = resp.formattedContent.ifBlank {
                                        FormattingEngine.formatForLinkedIn(resp.rawContent)
                                    }
                                    showRaw = false
                                    statusMessage = "Generated using ${resp.creditsUsed} credit(s)."
                                }.onFailure { err ->
                                    errorMessage = err.message
                                }
                                isGenerating = false
                            }
                        },
                        enabled = !isGenerating,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 52.dp)
                            .testTag("generate_submit_button")
                    ) {
                        if (isGenerating) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                strokeWidth = 2.dp,
                                color = MaterialTheme.colorScheme.onPrimary
                            )
                            Spacer(Modifier.width(10.dp))
                            Text("Generating...")
                        } else {
                            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(20.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Generate Post")
                        }
                    }
                }
            }

            if (activeContent.isBlank() && rawContent.isBlank() && !isGenerating) {
                EmptyStateCard(
                    icon = Icons.Rounded.AutoAwesome,
                    title = "Ready to write",
                    subtitle = "Describe your topic above and HookedIn will craft a formatted LinkedIn post in your voice.",
                    illustrationRes = R.drawable.img_ai_studio
                )
            } else if (activeContent.isNotBlank() || rawContent.isNotBlank()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("Result", style = MaterialTheme.typography.titleLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilterChip(
                            selected = !showRaw,
                            onClick = { showRaw = false },
                            label = { Text("Formatted") },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                        FilterChip(
                            selected = showRaw,
                            onClick = { showRaw = true },
                            label = { Text("Raw") },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }

                LinkedInFeedPreviewCard(
                    authorName = session.user?.name ?: "You",
                    authorSubtitle = session.user?.niche ?: "LinkedIn Creator",
                    avatarUrl = repository.resolveMediaUrl(session.user?.avatar),
                    content = activeContent
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = { ShareUtils.copyToClipboard(context, formattedContent.ifBlank { rawContent }) },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_copy_button")
                    ) {
                        Icon(Icons.Outlined.ContentCopy, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Copy")
                    }
                    OutlinedButton(
                        onClick = { onOpenFormat(formattedContent.ifBlank { rawContent }) },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_open_formatter_button")
                    ) {
                        Icon(Icons.Outlined.TextFormat, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Edit Format")
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilledTonalButton(
                        onClick = {
                            scope.launch {
                                isActionBusy = true
                                errorMessage = null
                                repository.createPost(
                                    CreatePostRequest(
                                        title = topic.take(60),
                                        rawContent = rawContent.ifBlank { formattedContent },
                                        formattedContent = formattedContent.ifBlank { rawContent },
                                        postType = postType,
                                        tone = tone,
                                        linkedInAccountId = session.activeLinkedInAccountId.takeIf { it != "all" }
                                    )
                                ).onSuccess {
                                    statusMessage = "Saved to drafts."
                                    onPostSaved()
                                }.onFailure { errorMessage = it.message }
                                isActionBusy = false
                            }
                        },
                        enabled = !isActionBusy,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_save_draft_button")
                    ) {
                        Icon(Icons.Outlined.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Save Draft")
                    }
                    OutlinedButton(
                        onClick = { onOpenTemplates(formattedContent.ifBlank { rawContent }) },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_og_button")
                    ) {
                        Icon(Icons.Outlined.Palette, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Graphic")
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = { showScheduleDialog = true },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_schedule_button")
                    ) {
                        Icon(Icons.Outlined.Schedule, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Schedule")
                    }
                    Button(
                        onClick = { showPublishDialog = true },
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 48.dp)
                            .testTag("generate_publish_button")
                    ) {
                        Icon(Icons.Outlined.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Post Now")
                    }
                }
            }

            Spacer(Modifier.height(24.dp))
        }
    }

    if (showScheduleDialog) {
        SchedulePostDialog(
            accounts = accounts,
            isSubmitting = isActionBusy,
            onDismiss = { showScheduleDialog = false },
            onConfirm = { date, time, accId ->
                scope.launch {
                    isActionBusy = true
                    errorMessage = null
                    val scheduleStr = DateTimeUtils.formatForScheduleApi(date, time)
                    repository.createScheduledPost(
                        ScheduleCreateRequest(
                            postContent = formattedContent.ifBlank { rawContent },
                            scheduledFor = scheduleStr,
                            linkedInAccountId = accId
                        )
                    ).onSuccess {
                        showScheduleDialog = false
                        statusMessage = "Scheduled for ${DateTimeUtils.formatDisplayDate(date)} at ${DateTimeUtils.formatDisplayTime(time)}."
                    }.onFailure { errorMessage = it.message }
                    isActionBusy = false
                }
            }
        )
    }

    if (showPublishDialog) {
        PublishPostDialog(
            accounts = accounts,
            isSubmitting = isActionBusy,
            onDismiss = { showPublishDialog = false },
            onConfirm = { visibility, accId ->
                scope.launch {
                    isActionBusy = true
                    errorMessage = null
                    repository.publishToLinkedIn(
                        LinkedInPublishRequest(
                            content = formattedContent.ifBlank { rawContent },
                            visibility = visibility,
                            linkedInAccountId = accId
                        )
                    ).onSuccess { resp ->
                        showPublishDialog = false
                        statusMessage = resp.message ?: "Published to LinkedIn!"
                    }.onFailure { errorMessage = it.message }
                    isActionBusy = false
                }
            }
        )
    }
}
