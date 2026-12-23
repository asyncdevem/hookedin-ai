package com.example.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavDestination.Companion.hasRoute
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.toRoute
import com.example.data.repository.HookedInRepository
import com.example.data.store.SessionSnapshot
import com.example.ui.navigation.AppRoute
import com.example.ui.screens.*
import com.example.ui.theme.HookedInTheme

private data class TopNavItem(
    val route: AppRoute,
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String,
    val matches: (androidx.navigation.NavDestination?) -> Boolean
)

@Composable
fun HookedInApp(repository: HookedInRepository) {
    val sessionOrNull by repository.sessionFlow.collectAsStateWithLifecycle(initialValue = null)
    val offlineDrafts by repository.offlineDraftsFlow.collectAsStateWithLifecycle(initialValue = emptyList())

    val session = sessionOrNull
    if (session == null) {
        HookedInTheme {
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = androidx.compose.ui.Alignment.Center
            ) {
                CircularProgressIndicator()
            }
        }
        return
    }

    LaunchedEffect(session.serverUrl, session.authToken) {
        repository.syncClient(session)
    }

    HookedInTheme(themeMode = session.themeMode) {
        val navController = rememberNavController()
        val backStackEntry by navController.currentBackStackEntryAsState()
        val currentDestination = backStackEntry?.destination

        val topNavItems = remember {
            listOf(
                TopNavItem(
                    route = AppRoute.Posts,
                    label = "Posts",
                    selectedIcon = Icons.Rounded.Article,
                    unselectedIcon = Icons.Outlined.Article,
                    testTag = "nav_posts",
                    matches = { it?.hasRoute<AppRoute.Posts>() == true }
                ),
                TopNavItem(
                    route = AppRoute.Create(),
                    label = "Create",
                    selectedIcon = Icons.Rounded.AutoAwesome,
                    unselectedIcon = Icons.Outlined.AutoAwesome,
                    testTag = "nav_create",
                    matches = { it?.hasRoute<AppRoute.Create>() == true }
                ),
                TopNavItem(
                    route = AppRoute.Format(),
                    label = "Format",
                    selectedIcon = Icons.Rounded.TextFormat,
                    unselectedIcon = Icons.Outlined.TextFormat,
                    testTag = "nav_format",
                    matches = { it?.hasRoute<AppRoute.Format>() == true }
                ),
                TopNavItem(
                    route = AppRoute.Calendar,
                    label = "Calendar",
                    selectedIcon = Icons.Rounded.CalendarMonth,
                    unselectedIcon = Icons.Outlined.CalendarMonth,
                    testTag = "nav_calendar",
                    matches = { it?.hasRoute<AppRoute.Calendar>() == true }
                ),
                TopNavItem(
                    route = AppRoute.Ideas,
                    label = "Ideas",
                    selectedIcon = Icons.Rounded.Lightbulb,
                    unselectedIcon = Icons.Outlined.Lightbulb,
                    testTag = "nav_ideas",
                    matches = { it?.hasRoute<AppRoute.Ideas>() == true }
                )
            )
        }

        val showTopLevelNav = topNavItems.any { it.matches(currentDestination) }

        val startDestination: AppRoute = remember {
            if (session.isAuthenticated || session.offlineModeChosen) AppRoute.Posts else AppRoute.Login
        }

        fun navigateTopLevel(target: AppRoute) {
            navController.navigate(target) {
                popUpTo(navController.graph.findStartDestination().id) {
                    saveState = true
                }
                launchSingleTop = true
                restoreState = true
            }
        }

        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val useRail = maxWidth >= 600.dp

            Row(modifier = Modifier.fillMaxSize()) {
                if (showTopLevelNav && useRail) {
                    NavigationRail(
                        modifier = Modifier.fillMaxHeight()
                    ) {
                        Spacer(Modifier.height(12.dp))
                        topNavItems.forEach { item ->
                            val selected = item.matches(currentDestination)
                            NavigationRailItem(
                                selected = selected,
                                onClick = { navigateTopLevel(item.route) },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                        contentDescription = item.label
                                    )
                                },
                                label = { Text(item.label) },
                                modifier = Modifier.testTag(item.testTag)
                            )
                        }
                    }
                }

                Scaffold(
                    modifier = Modifier.weight(1f),
                    contentWindowInsets = WindowInsets(0, 0, 0, 0),
                    bottomBar = {
                        if (showTopLevelNav && !useRail) {
                            NavigationBar {
                                topNavItems.forEach { item ->
                                    val selected = item.matches(currentDestination)
                                    NavigationBarItem(
                                        selected = selected,
                                        onClick = { navigateTopLevel(item.route) },
                                        icon = {
                                            Icon(
                                                imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                                contentDescription = item.label
                                            )
                                        },
                                        label = { Text(item.label, maxLines = 1) },
                                        modifier = Modifier.testTag(item.testTag)
                                    )
                                }
                            }
                        }
                    }
                ) { scaffoldPadding ->
                    NavHost(
                        navController = navController,
                        startDestination = startDestination,
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(scaffoldPadding)
                    ) {
                        composable<AppRoute.Login> {
                            LoginScreen(
                                serverUrl = session.serverUrl,
                                repository = repository,
                                onSignedIn = {
                                    navController.navigate(AppRoute.Posts) {
                                        popUpTo<AppRoute.Login> { inclusive = true }
                                    }
                                },
                                onEnterOfflineFormatter = {
                                    navController.navigate(AppRoute.Format()) {
                                        popUpTo<AppRoute.Login> { inclusive = true }
                                    }
                                }
                            )
                        }

                        composable<AppRoute.Posts> {
                            DashboardScreen(
                                session = session,
                                offlineDrafts = offlineDrafts,
                                repository = repository,
                                onOpenPostDetail = { postId ->
                                    navController.navigate(AppRoute.PostDetail(postId))
                                },
                                onOpenCreate = { navigateTopLevel(AppRoute.Create()) },
                                onOpenFormat = { text ->
                                    navController.navigate(AppRoute.Format(prefillText = text))
                                },
                                onOpenMedia = { navController.navigate(AppRoute.MediaLibrary) },
                                onOpenTemplates = { navController.navigate(AppRoute.Templates()) },
                                onOpenSettings = { navController.navigate(AppRoute.Settings) },
                                onOpenLogin = { navController.navigate(AppRoute.Login) }
                            )
                        }

                        composable<AppRoute.Create> { entry ->
                            val args = entry.toRoute<AppRoute.Create>()
                            GenerateScreen(
                                prefillTopic = args.prefillTopic,
                                session = session,
                                repository = repository,
                                onOpenFormat = { text ->
                                    navController.navigate(AppRoute.Format(prefillText = text))
                                },
                                onOpenTemplates = { content ->
                                    navController.navigate(AppRoute.Templates(prefillContent = content))
                                },
                                onOpenLogin = { navController.navigate(AppRoute.Login) },
                                onPostSaved = {}
                            )
                        }

                        composable<AppRoute.Format> { entry ->
                            val args = entry.toRoute<AppRoute.Format>()
                            FormatScreen(
                                prefillText = args.prefillText,
                                session = session,
                                repository = repository,
                                onOpenTemplates = { content ->
                                    navController.navigate(AppRoute.Templates(prefillContent = content))
                                }
                            )
                        }

                        composable<AppRoute.Calendar> {
                            CalendarScreen(
                                session = session,
                                repository = repository,
                                onOpenLogin = { navController.navigate(AppRoute.Login) }
                            )
                        }

                        composable<AppRoute.Ideas> {
                            IdeasScreen(
                                session = session,
                                repository = repository,
                                onTurnIntoPost = { topic ->
                                    navController.navigate(AppRoute.Create(prefillTopic = topic))
                                },
                                onOpenLogin = { navController.navigate(AppRoute.Login) }
                            )
                        }

                        composable<AppRoute.PostDetail> { entry ->
                            val args = entry.toRoute<AppRoute.PostDetail>()
                            PostDetailScreen(
                                postId = args.postId,
                                session = session,
                                repository = repository,
                                onBack = { navController.popBackStack() },
                                onOpenFormat = { text ->
                                    navController.navigate(AppRoute.Format(prefillText = text))
                                },
                                onOpenTemplates = { content ->
                                    navController.navigate(AppRoute.Templates(prefillContent = content))
                                }
                            )
                        }

                        composable<AppRoute.MediaLibrary> {
                            MediaLibraryScreen(
                                repository = repository,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable<AppRoute.Templates> { entry ->
                            val args = entry.toRoute<AppRoute.Templates>()
                            TemplatesScreen(
                                prefillContent = args.prefillContent,
                                session = session,
                                repository = repository,
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable<AppRoute.Settings> {
                            SettingsScreen(
                                session = session,
                                repository = repository,
                                onBack = { navController.popBackStack() },
                                onSignedOut = {
                                    navController.navigate(AppRoute.Login) {
                                        popUpTo(0) { inclusive = true }
                                    }
                                },
                                onOpenLogin = { navController.navigate(AppRoute.Login) }
                            )
                        }
                    }
                }
            }
        }
    }
}
