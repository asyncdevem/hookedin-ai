package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.*
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.*
import digital.zeppelinlabs.hookedin.util.DateTimeUtils
import digital.zeppelinlabs.hookedin.util.ShareUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PostDetailScreen(
    postId: String,
    session: SessionSnapshot,
    repository: HookedInRepository,
    onBack: () -> Unit,
    onOpenFormat: (String) -> Unit,
    onOpenTemplates: (String) -> Unit
) {
    BackHandler(onBack = onBack)

    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var post by remember { mutableStateOf<PostItem?>(null) }
    var accounts by remember { mutableStateOf<List<LinkedInAccount>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }
    var isBusy by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var generatedAsset by remember { mutableStateOf<OgAssetInfo?>(null) }

    var showScheduleDialog by remember { mutableStateOf(false) }
    var showPublishDialog by remember { mutableStateOf(false) }
    var showDeleteConfirm by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            isLoading = true
            errorMessage = null
            repository.getLinkedInAccounts().onSuccess { accounts = it.accounts }
            repository.getPost(postId)
                .onSuccess { post = it }
                .onFailure { errorMessage = it.message }
            isLoading = false
        }
    }

    LaunchedEffect(postId) { load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Post Details", style = MaterialTheme.typography.titleLarge) },
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("post_detail_back")) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = stringResource(R.string.cd_back))
                    }
                },
                actions = {
                    if (post != null) {
                        IconButton(
                            onClick = { showDeleteConfirm = true },
                            modifier = Modifier.testTag("post_detail_delete")
                        ) {
                            Icon(Icons.Outlined.DeleteOutline, contentDescription = stringResource(R.string.action_delete))
                        }
                    }
                }
            )
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when {
                isLoading -> {
                    CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
                }
                errorMessage != null && post == null -> {
                    Box(modifier = Modifier.padding(16.dp)) {
                        ErrorBanner(message = errorMessage.orEmpty(), onRetry = { load() })
                    }
                }
                post != null -> {
                    val p = post!!
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        if (errorMessage != null) {
                            ErrorBanner(message = errorMessage.orEmpty(), onDismiss = { errorMessage = null })
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            PostStatusBadge(status = p.status, source = p.source)
                            if (!p.postType.isNullOrBlank()) {
                                StatusPill(
                                    label = p.postType.replaceFirstChar { it.uppercase() },
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (!p.tone.isNullOrBlank()) {
                                StatusPill(
                                    label = p.tone.replaceFirstChar { it.uppercase() },
                                    containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                    contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        if (!p.scheduledFor.isNullOrBlank()) {
                            Surface(
                                shape = MaterialTheme.shapes.small,
                                color = MaterialTheme.colorScheme.primaryContainer
                            ) {
                                Text(
                                    text = "Scheduled for ${DateTimeUtils.formatDisplayDateTime(p.scheduledFor)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                )
                            }
                        }

                        if (!p.errorMessage.isNullOrBlank()) {
                            ErrorBanner(message = "Publish error: ${p.errorMessage}")
                        }

                        LinkedInFeedPreviewCard(
                            authorName = session.user?.name ?: "You",
                            authorSubtitle = session.user?.niche ?: "LinkedIn Creator",
                            avatarUrl = repository.resolveMediaUrl(session.user?.avatar),
                            content = p.displayContent,
                            mediaUrl = repository.resolveMediaUrl(generatedAsset?.imageUrl ?: p.mediaUrl)
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { ShareUtils.copyToClipboard(context, p.displayContent) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.ContentCopy, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Copy")
                            }
                            OutlinedButton(
                                onClick = { ShareUtils.shareToLinkedIn(context, p.displayContent) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Share")
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            FilledTonalButton(
                                onClick = { onOpenFormat(p.displayContent) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.TextFormat, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Formatter")
                            }
                            FilledTonalButton(
                                onClick = { onOpenTemplates(p.displayContent) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.Palette, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("OG Studio")
                            }
                        }

                        Surface(
                            shape = MaterialTheme.shapes.medium,
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text("Server OG Graphic", style = MaterialTheme.typography.titleSmall)
                                Text(
                                    text = "Generate a branded 1200×628 LinkedIn graphic using HookedIn's backend renderer.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                OutlinedButton(
                                    onClick = {
                                        scope.launch {
                                            isBusy = true
                                            errorMessage = null
                                            repository.createOgAsset(
                                                OgCreateRequest(
                                                    postId = if (p.source == "draft") p.id else null,
                                                    scheduledPostId = if (p.source == "scheduled") p.id else null,
                                                    content = p.displayContent
                                                )
                                            ).onSuccess { asset ->
                                                generatedAsset = asset
                                                Toast.makeText(context, "OG graphic generated!", Toast.LENGTH_SHORT).show()
                                            }.onFailure { errorMessage = it.message }
                                            isBusy = false
                                        }
                                    },
                                    enabled = !isBusy,
                                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                                ) {
                                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(6.dp))
                                    Text(if (isBusy) "Working..." else "Generate OG Graphic")
                                }
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { showScheduleDialog = true },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.Schedule, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Schedule")
                            }
                            Button(
                                onClick = { showPublishDialog = true },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            ) {
                                Icon(Icons.Outlined.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Post Now")
                            }
                        }
                    }
                }
            }
        }
    }

    if (showScheduleDialog && post != null) {
        SchedulePostDialog(
            accounts = accounts,
            isSubmitting = isBusy,
            onDismiss = { showScheduleDialog = false },
            onConfirm = { date, time, accId ->
                scope.launch {
                    isBusy = true
                    repository.createScheduledPost(
                        ScheduleCreateRequest(
                            postContent = post!!.displayContent,
                            scheduledFor = DateTimeUtils.formatForScheduleApi(date, time),
                            linkedInAccountId = accId,
                            hasMedia = (generatedAsset?.imageUrl ?: post!!.mediaUrl) != null,
                            mediaUrl = generatedAsset?.imageUrl ?: post!!.mediaUrl,
                            mediaType = if (generatedAsset != null) "image" else post!!.mediaType
                        )
                    ).onSuccess {
                        showScheduleDialog = false
                        Toast.makeText(context, "Post scheduled!", Toast.LENGTH_SHORT).show()
                    }.onFailure { errorMessage = it.message }
                    isBusy = false
                }
            }
        )
    }

    if (showPublishDialog && post != null) {
        PublishPostDialog(
            accounts = accounts,
            isSubmitting = isBusy,
            onDismiss = { showPublishDialog = false },
            onConfirm = { visibility, accId ->
                scope.launch {
                    isBusy = true
                    repository.publishToLinkedIn(
                        LinkedInPublishRequest(
                            content = post!!.displayContent,
                            visibility = visibility,
                            linkedInAccountId = accId
                        )
                    ).onSuccess {
                        showPublishDialog = false
                        Toast.makeText(context, it.message ?: "Published!", Toast.LENGTH_SHORT).show()
                    }.onFailure { errorMessage = it.message }
                    isBusy = false
                }
            }
        )
    }

    if (showDeleteConfirm && post != null) {
        AlertDialog(
            onDismissRequest = { showDeleteConfirm = false },
            title = { Text("Delete post?") },
            text = { Text("This action cannot be undone.") },
            confirmButton = {
                TextButton(
                    onClick = {
                        scope.launch {
                            isBusy = true
                            val result = if (post!!.source == "scheduled") {
                                repository.deleteScheduledPost(post!!.id)
                            } else {
                                repository.deletePost(post!!.id)
                            }
                            result.onSuccess {
                                showDeleteConfirm = false
                                onBack()
                            }.onFailure {
                                showDeleteConfirm = false
                                errorMessage = it.message
                            }
                            isBusy = false
                        }
                    },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) { Text("Delete", color = MaterialTheme.colorScheme.error) }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteConfirm = false }, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text("Cancel")
                }
            }
        )
    }
}
