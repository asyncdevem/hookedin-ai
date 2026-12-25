package digital.zeppelinlabs.hookedin.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import digital.zeppelinlabs.hookedin.R
import digital.zeppelinlabs.hookedin.data.api.LinkedInAccount
import digital.zeppelinlabs.hookedin.data.api.ScheduleCreateRequest
import digital.zeppelinlabs.hookedin.data.api.ScheduledPostItem
import digital.zeppelinlabs.hookedin.data.repository.HookedInRepository
import digital.zeppelinlabs.hookedin.data.store.SessionSnapshot
import digital.zeppelinlabs.hookedin.ui.components.*
import digital.zeppelinlabs.hookedin.util.DateTimeUtils
import digital.zeppelinlabs.hookedin.util.ShareUtils
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.YearMonth

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CalendarScreen(
    session: SessionSnapshot,
    repository: HookedInRepository,
    onOpenLogin: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var currentMonth by remember { mutableStateOf(YearMonth.now()) }
    var selectedDate by remember { mutableStateOf<LocalDate?>(null) }
    var scheduledPosts by remember { mutableStateOf<List<ScheduledPostItem>>(emptyList()) }
    var accounts by remember { mutableStateOf<List<LinkedInAccount>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var showNewScheduleContent by remember { mutableStateOf(false) }
    var newPostDraft by remember { mutableStateOf("") }
    var showScheduleDialog by remember { mutableStateOf(false) }
    var isBusy by remember { mutableStateOf(false) }

    fun load() {
        if (!session.isAuthenticated) return
        scope.launch {
            isLoading = true
            errorMessage = null
            repository.getLinkedInAccounts().onSuccess { accounts = it.accounts }
            repository.getScheduledPosts()
                .onSuccess { scheduledPosts = it }
                .onFailure { errorMessage = it.message }
            isLoading = false
        }
    }

    LaunchedEffect(session.isAuthenticated) { load() }

    val postsByDate = remember(scheduledPosts) {
        scheduledPosts.groupBy { DateTimeUtils.parseIsoToLocalDate(it.scheduledFor) }
    }

    val visiblePosts = remember(scheduledPosts, selectedDate) {
        if (selectedDate == null) scheduledPosts
        else scheduledPosts.filter { DateTimeUtils.parseIsoToLocalDate(it.scheduledFor) == selectedDate }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("Calendar", style = MaterialTheme.typography.headlineLarge)
                        Text(
                            text = "${scheduledPosts.size} scheduled post(s)",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    if (session.isAuthenticated) {
                        IconButton(onClick = { load() }, modifier = Modifier.testTag("calendar_refresh_button")) {
                            Icon(Icons.Outlined.Refresh, contentDescription = stringResource(R.string.cd_refresh))
                        }
                    }
                }
            )
        },
        floatingActionButton = {
            if (session.isAuthenticated) {
                ExtendedFloatingActionButton(
                    onClick = { showNewScheduleContent = true },
                    icon = { Icon(Icons.Rounded.Add, contentDescription = null) },
                    text = { Text("Schedule") },
                    modifier = Modifier.testTag("calendar_schedule_fab")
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
                        icon = Icons.Outlined.CalendarMonth,
                        title = "Sign in to view your schedule",
                        subtitle = "Connect your HookedIn account to manage queued LinkedIn posts on the calendar.",
                        actionLabel = "Sign in",
                        onAction = onOpenLogin,
                        illustrationRes = R.drawable.img_empty_calendar
                    )
                }
                return@LazyColumn
            }

            if (errorMessage != null) {
                item {
                    ErrorBanner(message = errorMessage.orEmpty(), onRetry = { load() }, onDismiss = { errorMessage = null })
                }
            }

            // Month calendar card
            item {
                Surface(
                    shape = MaterialTheme.shapes.large,
                    color = MaterialTheme.colorScheme.surface,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            IconButton(onClick = { currentMonth = currentMonth.minusMonths(1) }) {
                                Icon(Icons.Outlined.ChevronLeft, contentDescription = stringResource(R.string.cd_prev_month))
                            }
                            Text(
                                text = DateTimeUtils.formatMonthYear(currentMonth.atDay(1)),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.Bold
                            )
                            IconButton(onClick = { currentMonth = currentMonth.plusMonths(1) }) {
                                Icon(Icons.Outlined.ChevronRight, contentDescription = stringResource(R.string.cd_next_month))
                            }
                        }

                        // Weekday labels
                        Row(modifier = Modifier.fillMaxWidth()) {
                            listOf("S", "M", "T", "W", "T", "F", "S").forEach { d ->
                                Text(
                                    text = d,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }

                        val firstDay = currentMonth.atDay(1)
                        val leadingEmpty = firstDay.dayOfWeek.value % 7 // Sunday = 0
                        val daysInMonth = currentMonth.lengthOfMonth()
                        val totalCells = leadingEmpty + daysInMonth
                        val rows = (totalCells + 6) / 7
                        val today = LocalDate.now()

                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            for (row in 0 until rows) {
                                Row(modifier = Modifier.fillMaxWidth()) {
                                    for (col in 0 until 7) {
                                        val index = row * 7 + col
                                        val dayNum = index - leadingEmpty + 1
                                        if (dayNum < 1 || dayNum > daysInMonth) {
                                            Spacer(modifier = Modifier.weight(1f).height(48.dp))
                                        } else {
                                            val date = currentMonth.atDay(dayNum)
                                            val isSelected = selectedDate == date
                                            val isToday = date == today
                                            val count = postsByDate[date]?.size ?: 0
                                            Box(
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .height(48.dp)
                                                    .clip(CircleShape)
                                                    .background(
                                                        when {
                                                            isSelected -> MaterialTheme.colorScheme.primary
                                                            isToday -> MaterialTheme.colorScheme.primaryContainer
                                                            else -> androidx.compose.ui.graphics.Color.Transparent
                                                        }
                                                    )
                                                    .clickable {
                                                        selectedDate = if (isSelected) null else date
                                                    },
                                                contentAlignment = Alignment.Center
                                            ) {
                                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                                    Text(
                                                        text = "$dayNum",
                                                        style = MaterialTheme.typography.bodySmall,
                                                        fontWeight = if (isToday || isSelected || count > 0) FontWeight.Bold else FontWeight.Normal,
                                                        color = when {
                                                            isSelected -> MaterialTheme.colorScheme.onPrimary
                                                            isToday -> MaterialTheme.colorScheme.onPrimaryContainer
                                                            else -> MaterialTheme.colorScheme.onSurface
                                                        }
                                                    )
                                                    if (count > 0) {
                                                        Box(
                                                            modifier = Modifier
                                                                .size(5.dp)
                                                                .clip(CircleShape)
                                                                .background(
                                                                    if (isSelected) MaterialTheme.colorScheme.onPrimary
                                                                    else MaterialTheme.colorScheme.primary
                                                                )
                                                        )
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        if (selectedDate != null) {
                            TextButton(
                                onClick = { selectedDate = null },
                                modifier = Modifier.align(Alignment.End).heightIn(min = 48.dp)
                            ) {
                                Text("Show all dates")
                            }
                        }
                    }
                }
            }

            if (isLoading && scheduledPosts.isEmpty()) {
                item {
                    Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator()
                    }
                }
            } else if (visiblePosts.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Outlined.EventAvailable,
                        title = stringResource(R.string.empty_schedule_title),
                        subtitle = if (selectedDate != null) "No posts queued for ${DateTimeUtils.formatDisplayDate(selectedDate!!)}."
                        else stringResource(R.string.empty_schedule_subtitle),
                        illustrationRes = R.drawable.img_empty_calendar
                    )
                }
            } else {
                items(visiblePosts, key = { it.id }) { item ->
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
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                PostStatusBadge(status = item.status, source = "scheduled")
                                Text(
                                    text = DateTimeUtils.formatDisplayDateTime(item.scheduledFor),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                            Text(
                                text = item.postContent,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 4,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (!item.errorMessage.isNullOrBlank()) {
                                Text(
                                    text = "Error: ${item.errorMessage}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.error
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                IconButton(onClick = { ShareUtils.copyToClipboard(context, item.postContent) }) {
                                    Icon(Icons.Outlined.ContentCopy, contentDescription = "Copy", modifier = Modifier.size(18.dp))
                                }
                                IconButton(onClick = {
                                    scope.launch {
                                        repository.deleteScheduledPost(item.id)
                                            .onSuccess {
                                                scheduledPosts = scheduledPosts.filterNot { it.id == item.id }
                                                Toast.makeText(context, "Removed from schedule", Toast.LENGTH_SHORT).show()
                                            }
                                            .onFailure { errorMessage = it.message }
                                    }
                                }) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete", modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            }

            item { Spacer(Modifier.height(72.dp)) }
        }
    }

    if (showNewScheduleContent) {
        AlertDialog(
            onDismissRequest = { showNewScheduleContent = false },
            title = { Text("Quick schedule post") },
            text = {
                OutlinedTextField(
                    value = newPostDraft,
                    onValueChange = { newPostDraft = it },
                    label = { Text("Post content") },
                    minLines = 4,
                    maxLines = 8,
                    modifier = Modifier.fillMaxWidth().testTag("calendar_new_post_input")
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (newPostDraft.isNotBlank()) {
                            showNewScheduleContent = false
                            showScheduleDialog = true
                        }
                    },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) { Text("Pick Date") }
            },
            dismissButton = {
                TextButton(onClick = { showNewScheduleContent = false }, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text("Cancel")
                }
            }
        )
    }

    if (showScheduleDialog) {
        SchedulePostDialog(
            initialDate = selectedDate ?: LocalDate.now().plusDays(1),
            accounts = accounts,
            isSubmitting = isBusy,
            onDismiss = { showScheduleDialog = false },
            onConfirm = { date, time, accId ->
                scope.launch {
                    isBusy = true
                    repository.createScheduledPost(
                        ScheduleCreateRequest(
                            postContent = newPostDraft.trim(),
                            scheduledFor = DateTimeUtils.formatForScheduleApi(date, time),
                            linkedInAccountId = accId
                        )
                    ).onSuccess {
                        showScheduleDialog = false
                        newPostDraft = ""
                        Toast.makeText(context, "Post scheduled!", Toast.LENGTH_SHORT).show()
                        load()
                    }.onFailure { errorMessage = it.message }
                    isBusy = false
                }
            }
        )
    }
}
