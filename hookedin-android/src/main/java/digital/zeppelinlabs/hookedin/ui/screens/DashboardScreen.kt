package digital.zeppelinlabs.hookedin.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.LinkedInAccount
import digital.zeppelinlabs.hookedin.data.api.OfflineDraft
import digital.zeppelinlabs.hookedin.data.api.PostItem
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.*
import digital.zeppelinlabs.hookedin.util.DateTimeUtils
import digital.zeppelinlabs.hookedin.util.ShareUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    session: SessionSnapshot,
    offlineDrafts: List<OfflineDraft>,
    repository: HookedInRepository,
    onOpenPostDetail: (String) -> Unit,
    onOpenCreate: () -> Unit,
    onOpenFormat: (String?) -> Unit,
    onOpenMedia: () -> Unit,
    onOpenTemplates: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenLogin: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var posts by remember { mutableStateOf<List<PostItem>>(emptyList()) }
    var accounts by remember { mutableStateOf<List<LinkedInAccount>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var selectedFilter by remember { mutableStateOf("all") }

    fun loadData() {
        if (!session.isAuthenticated) return
        scope.launch {
            isLoading = true
            errorMessage = null
            repository.getLinkedInAccounts().onSuccess { resp ->
                accounts = resp.accounts
            }
            repository.getPosts(session.activeLinkedInAccountId)
                .onSuccess { list -> posts = list }
                .onFailure { err -> errorMessage = err.message }
            isLoading = false
        }
    }

    LaunchedEffect(session.isAuthenticated, session.activeLinkedInAccountId) {
        if (session.isAuthenticated) loadData()
    }

    val filteredPosts = remember(posts, selectedFilter) {
        when (selectedFilter) {
            "draft" -> posts.filter { it.source == "draft" }
            "scheduled" -> posts.filter { it.source == "scheduled" && (it.status == "pending" || it.status == "scheduled") }
            "published" -> posts.filter { it.status == "published" || it.status == "posted" }
            else -> posts
        }
    }

    val draftCount = remember(posts) { posts.count { it.source == "draft" } }
    val scheduledCount = remember(posts) { posts.count { it.source == "scheduled" && (it.status == "pending" || it.status == "scheduled") } }
    val publishedCount = remember(posts) { posts.count { it.status == "published" || it.status == "posted" } }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("HookedIn", style = MaterialTheme.typography.headlineLarge)
                        Text(
                            text = if (session.isAuthenticated) {
                                session.user?.name ?: session.user?.email ?: "Creator Workspace"
                            } else {
                                "Offline Studio"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                },
                actions = {
                    if (session.isAuthenticated) {
                        IconButton(onClick = { loadData() }, modifier = Modifier.testTag("dashboard_refresh_button")) {
                            Icon(Icons.Outlined.Refresh, contentDescription = stringResource(R.string.cd_refresh))
                        }
                        IconButton(onClick = onOpenMedia, modifier = Modifier.testTag("dashboard_media_button")) {
                            Icon(Icons.Outlined.PermMedia, contentDescription = stringResource(R.string.cd_media_library))
                        }
                    }
                    IconButton(onClick = onOpenTemplates, modifier = Modifier.testTag("dashboard_templates_button")) {
                        Icon(Icons.Outlined.Palette, contentDescription = stringResource(R.string.cd_templates))
                    }
                    IconButton(onClick = onOpenSettings, modifier = Modifier.testTag("dashboard_settings_button")) {
                        Icon(Icons.Outlined.Settings, contentDescription = stringResource(R.string.cd_settings))
                    }
                }
            )
        },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { if (session.isAuthenticated) onOpenCreate() else onOpenFormat(null) },
                icon = {
                    Icon(
                        imageVector = if (session.isAuthenticated) Icons.Rounded.AutoAwesome else Icons.Rounded.Add,
                        contentDescription = null
                    )
                },
                text = { Text(if (session.isAuthenticated) "New Post" else "Format Post") },
                modifier = Modifier.testTag("dashboard_fab")
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (!session.isAuthenticated) {
                item {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.large,
                        color = MaterialTheme.colorScheme.primaryContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Offline Creator Mode",
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Text(
                                text = "Use the 11-style Unicode Formatter, save local drafts, and export OG graphics without an account. Sign in to sync drafts, generate with AI, and schedule posts.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = onOpenLogin,
                                    modifier = Modifier
                                        .heightIn(min = 48.dp)
                                        .testTag("dashboard_connect_button")
                                ) { Text("Sign in") }
                                OutlinedButton(
                                    onClick = { onOpenFormat(null) },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                ) { Text("Open Formatter") }
                            }
                        }
                    }
                }
                item {
                    Text(
                        text = "Saved Offline Drafts (${offlineDrafts.size})",
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
                if (offlineDrafts.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.EditNote,
                            title = "No local drafts yet",
                            subtitle = "Format a LinkedIn post and tap Save Draft to keep it here offline.",
                            actionLabel = "Open Formatter",
                            onAction = { onOpenFormat(null) },
                            illustrationRes = R.drawable.img_empty_posts
                        )
                    }
                } else {
                    items(offlineDrafts, key = { it.id }) { draft ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onOpenFormat(draft.content) }
                                .testTag("offline_draft_card"),
                            shape = MaterialTheme.shapes.medium,
                            color = MaterialTheme.colorScheme.surface,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                        ) {
                            Column(
                                modifier = Modifier.padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = draft.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    StatusPill(
                                        label = "Local",
                                        containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                        contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Text(
                                    text = draft.content,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 3,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = DateTimeUtils.formatDisplayDateTime(draft.updatedAt),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Row {
                                        IconButton(onClick = { ShareUtils.copyToClipboard(context, draft.content) }) {
                                            Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy draft", modifier = Modifier.size(18.dp))
                                        }
                                        IconButton(onClick = { scope.launch { repository.deleteOfflineDraft(draft.id) } }) {
                                            Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete draft", modifier = Modifier.size(18.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                // KPI summary strip
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        KpiMiniCard("Credits", "${session.user?.creditsRemaining ?: 0}", Modifier.weight(1f))
                        KpiMiniCard("Drafts", "$draftCount", Modifier.weight(1f))
                        KpiMiniCard("Scheduled", "$scheduledCount", Modifier.weight(1f))
                        KpiMiniCard("Posted", "$publishedCount", Modifier.weight(1f))
                    }
                }

                // Multi-account switcher chips
                if (accounts.size > 1) {
                    item {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            item {
                                FilterChip(
                                    selected = session.activeLinkedInAccountId == "all",
                                    onClick = { scope.launch { repository.setActiveLinkedInAccount("all") } },
                                    label = { Text("All Accounts") },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                )
                            }
                            items(accounts, key = { it.id }) { acc ->
                                FilterChip(
                                    selected = session.activeLinkedInAccountId == acc.id,
                                    onClick = { scope.launch { repository.setActiveLinkedInAccount(acc.id) } },
                                    label = { Text(acc.name ?: "LinkedIn") },
                                    leadingIcon = {
                                        AccountAvatar(name = acc.name, imageUrl = acc.avatar, size = 20.dp)
                                    },
                                    modifier = Modifier.heightIn(min = 48.dp)
                                )
                            }
                        }
                    }
                }

                // Status filter chips
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        val filters = listOf(
                            "all" to "All (${posts.size})",
                            "draft" to "Drafts ($draftCount)",
                            "scheduled" to "Scheduled ($scheduledCount)",
                            "published" to "Published ($publishedCount)"
                        )
                        items(filters, key = { it.first }) { (key, label) ->
                            FilterChip(
                                selected = selectedFilter == key,
                                onClick = { selectedFilter = key },
                                label = { Text(label) },
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("filter_chip_$key")
                            )
                        }
                    }
                }

                if (errorMessage != null) {
                    item {
                        ErrorBanner(
                            message = errorMessage.orEmpty(),
                            onRetry = { loadData() },
                            onDismiss = { errorMessage = null }
                        )
                    }
                }

                if (isLoading && posts.isEmpty()) {
                    item {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 48.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator()
                        }
                    }
                } else if (filteredPosts.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.Article,
                            title = stringResource(R.string.empty_posts_title),
                            subtitle = stringResource(R.string.empty_posts_subtitle),
                            actionLabel = "Generate Post",
                            onAction = onOpenCreate,
                            illustrationRes = R.drawable.img_empty_posts
                        )
                    }
                } else {
                    items(filteredPosts, key = { "${it.source}_${it.id}" }) { post ->
                        PostSummaryCard(
                            post = post,
                            onClick = { onOpenPostDetail(post.id) },
                            onCopy = { ShareUtils.copyToClipboard(context, post.displayContent) }
                        )
                    }
                }
            }

            item { Spacer(Modifier.height(72.dp)) }
        }
    }
}

@Composable
private fun KpiMiniCard(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.primary
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun PostSummaryCard(
    post: PostItem,
    onClick: () -> Unit,
    onCopy: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .testTag("post_item_card"),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                PostStatusBadge(status = post.status, source = post.source)
                if (!post.postType.isNullOrBlank()) {
                    StatusPill(
                        label = post.postType.replaceFirstChar { it.uppercase() },
                        containerColor = MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Spacer(Modifier.weight(1f))
                if (post.hasMedia) {
                    Icon(
                        imageVector = Icons.Outlined.Image,
                        contentDescription = "Has media",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }

            Text(
                text = post.displayTitle,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Text(
                text = post.displayContent,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                val dateLabel = if (post.source == "scheduled" && !post.scheduledFor.isNullOrBlank()) {
                    "Scheduled ${DateTimeUtils.formatDisplayDateTime(post.scheduledFor)}"
                } else {
                    DateTimeUtils.formatDisplayDate(post.updatedAt ?: post.createdAt)
                }
                Text(
                    text = dateLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                IconButton(onClick = onCopy, modifier = Modifier.testTag("post_copy_button")) {
                    Icon(
                        imageVector = Icons.Outlined.ContentCopy,
                        contentDescription = stringResource(R.string.action_copy),
                        modifier = Modifier.size(18.dp),
                        tint = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
