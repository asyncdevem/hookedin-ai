package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.ContentIdea
import digital.zeppelinlabs.hookedin.data.api.CreateIdeaRequest
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.EmptyStateCard
import digital.zeppelinlabs.hookedin.ui.components.ErrorBanner
import digital.zeppelinlabs.hookedin.ui.components.StatusPill
import digital.zeppelinlabs.hookedin.ui.theme.AmberContainer
import digital.zeppelinlabs.hookedin.ui.theme.RedContainer
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun IdeasScreen(
    session: SessionSnapshot,
    repository: HookedInRepository,
    onTurnIntoPost: (String) -> Unit,
    onOpenLogin: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var ideas by remember { mutableStateOf<List<ContentIdea>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var showAddDialog by remember { mutableStateOf(false) }

    fun load() {
        if (!session.isAuthenticated) return
        scope.launch {
            isLoading = true
            errorMessage = null
            repository.getIdeas("active")
                .onSuccess { ideas = it }
                .onFailure { errorMessage = it.message }
            isLoading = false
        }
    }

    LaunchedEffect(session.isAuthenticated) { load() }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("Ideas", style = MaterialTheme.typography.headlineLarge)
                        Text(
                            text = "Capture hooks & turn them into posts",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    if (session.isAuthenticated) {
                        IconButton(onClick = { load() }, modifier = Modifier.testTag("ideas_refresh_button")) {
                            Icon(Icons.Outlined.Refresh, contentDescription = stringResource(R.string.cd_refresh))
                        }
                    }
                }
            )
        },
        floatingActionButton = {
            if (session.isAuthenticated) {
                ExtendedFloatingActionButton(
                    onClick = { showAddDialog = true },
                    icon = { Icon(Icons.Rounded.Add, contentDescription = stringResource(R.string.cd_add_idea)) },
                    text = { Text("New Idea") },
                    modifier = Modifier.testTag("ideas_add_fab")
                )
            }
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
                    EmptyStateCard(
                        icon = Icons.Outlined.Lightbulb,
                        title = "Sign in to sync ideas",
                        subtitle = "Save post topics and hooks to your HookedIn backlog and send any idea straight into AI Studio.",
                        actionLabel = "Sign in",
                        onAction = onOpenLogin,
                        illustrationRes = R.drawable.img_empty_ideas
                    )
                }
                return@LazyColumn
            }

            if (errorMessage != null) {
                item {
                    ErrorBanner(message = errorMessage.orEmpty(), onRetry = { load() }, onDismiss = { errorMessage = null })
                }
            }

            if (isLoading && ideas.isEmpty()) {
                item {
                    Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                }
            } else if (ideas.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Outlined.Lightbulb,
                        title = stringResource(R.string.empty_ideas_title),
                        subtitle = stringResource(R.string.empty_ideas_subtitle),
                        actionLabel = "Add Idea",
                        onAction = { showAddDialog = true },
                        illustrationRes = R.drawable.img_empty_ideas
                    )
                }
            } else {
                items(ideas, key = { it.id }) { idea ->
                    Surface(
                        shape = MaterialTheme.shapes.medium,
                        color = MaterialTheme.colorScheme.surface,
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth().testTag("idea_card")
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                val (bg, fg) = when (idea.priority.lowercase()) {
                                    "high" -> RedContainer to Color(0xFF991B1B)
                                    "low" -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
                                    else -> AmberContainer to Color(0xFF92400E)
                                }
                                StatusPill(
                                    label = idea.priority.replaceFirstChar { it.uppercase() },
                                    containerColor = bg,
                                    contentColor = fg
                                )
                                IconButton(onClick = {
                                    scope.launch {
                                        repository.deleteIdea(idea.id)
                                            .onSuccess {
                                                ideas = ideas.filterNot { it.id == idea.id }
                                                Toast.makeText(context, "Idea removed", Toast.LENGTH_SHORT).show()
                                            }
                                            .onFailure { errorMessage = it.message }
                                    }
                                }) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete idea", modifier = Modifier.size(18.dp))
                                }
                            }

                            Text(
                                text = idea.topic,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )

                            if (!idea.notes.isNullOrBlank()) {
                                Text(
                                    text = idea.notes,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }

                            if (idea.tags.isNotEmpty()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    idea.tags.take(4).forEach { tag ->
                                        StatusPill(
                                            label = "#$tag",
                                            containerColor = MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                                        )
                                    }
                                }
                            }

                            FilledTonalButton(
                                onClick = { onTurnIntoPost(idea.topic) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .testTag("idea_generate_button")
                            ) {
                                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Turn into Post")
                            }
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(72.dp)) }
        }
    }

    if (showAddDialog) {
        var topic by remember { mutableStateOf("") }
        var notes by remember { mutableStateOf("") }
        var tagsText by remember { mutableStateOf("") }
        var priority by remember { mutableStateOf("medium") }
        var isSubmitting by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("New Content Idea") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = topic,
                        onValueChange = { topic = it },
                        label = { Text("Topic or hook") },
                        singleLine = false,
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth().testTag("idea_topic_input")
                    )
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Notes (optional)") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = tagsText,
                        onValueChange = { tagsText = it },
                        label = { Text("Tags (comma-separated)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Text("Priority", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("low" to "Low", "medium" to "Medium", "high" to "High").forEach { (id, label) ->
                            FilterChip(
                                selected = priority == id,
                                onClick = { priority = id },
                                label = { Text(label) },
                                modifier = Modifier.weight(1f).heightIn(min = 48.dp)
                            )
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (topic.isBlank()) return@Button
                        scope.launch {
                            isSubmitting = true
                            val tags = tagsText.split(",").map { it.trim().removePrefix("#") }.filter { it.isNotEmpty() }
                            repository.createIdea(
                                CreateIdeaRequest(
                                    topic = topic.trim(),
                                    notes = notes.trim().takeIf { it.isNotEmpty() },
                                    tags = tags,
                                    priority = priority
                                )
                            ).onSuccess { created ->
                                ideas = listOf(created) + ideas
                                showAddDialog = false
                            }.onFailure {
                                errorMessage = it.message
                                showAddDialog = false
                            }
                            isSubmitting = false
                        }
                    },
                    enabled = !isSubmitting,
                    modifier = Modifier.heightIn(min = 48.dp).testTag("idea_save_button")
                ) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text("Cancel")
                }
            }
        )
    }
}
