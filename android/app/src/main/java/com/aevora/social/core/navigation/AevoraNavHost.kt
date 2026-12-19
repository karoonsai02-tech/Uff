package com.aevora.social.core.navigation

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AddBox
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.aevora.social.core.designsystem.AevoraMark
import com.aevora.social.core.designsystem.ChampagneGold
import com.aevora.social.feature.home.HealthUiState
import com.aevora.social.feature.home.HealthViewModel

enum class AevoraDestination(
    val route: String,
    val label: String,
    val icon: ImageVector,
) {
    HOME("home", "Home", Icons.Outlined.Home),
    DISCOVER("discover", "Discover", Icons.Outlined.Search),
    CREATE("create", "Create", Icons.Outlined.AddBox),
    ACTIVITY("activity", "Activity", Icons.Outlined.Notifications),
    PROFILE("profile", "Profile", Icons.Outlined.Person),
}

@Composable
fun AevoraNavHost() {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(
                containerColor = MaterialTheme.colorScheme.surface,
                tonalElevation = 0.dp,
            ) {
                AevoraDestination.entries.forEach { dest ->
                    NavigationBarItem(
                        selected = currentRoute == dest.route,
                        onClick = {
                            navController.navigate(dest.route) {
                                popUpTo(AevoraDestination.HOME.route) { saveState = true }
                                launchSingleTop = true
                                restoreState = true
                            }
                        },
                        icon = { Icon(dest.icon, contentDescription = dest.label) },
                        label = { Text(dest.label, maxLines = 1) },
                    )
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = AevoraDestination.HOME.route,
            modifier = Modifier.padding(padding),
        ) {
            composable(AevoraDestination.HOME.route) {
                val viewModel: HealthViewModel = hiltViewModel()
                val state by viewModel.state.collectAsStateWithLifecycle()
                HomeFoundationScreen(state = state, onRetry = viewModel::refresh)
            }
            composable(AevoraDestination.DISCOVER.route) {
                FoundationPlaceholderScreen(
                    title = "Discover",
                    milestone = "Milestone 4",
                    description = "Safe, cursor-paginated user lookup and transparent discovery arrive once identity and social graph APIs are verified.",
                )
            }
            composable(AevoraDestination.CREATE.route) {
                FoundationPlaceholderScreen(
                    title = "Create",
                    milestone = "Milestone 3",
                    description = "Direct-to-object-storage presigned uploads with client compression and WorkManager retry launch in Milestone 3.",
                )
            }
            composable(AevoraDestination.ACTIVITY.route) {
                FoundationPlaceholderScreen(
                    title = "Activity",
                    milestone = "Milestone 4",
                    description = "Persisted notifications with quiet hours and FCM push delivery controls will appear here.",
                )
            }
            composable(AevoraDestination.PROFILE.route) {
                FoundationPlaceholderScreen(
                    title = "Profile",
                    milestone = "Milestone 2",
                    description = "Authentication, Argon2id sessions, private account visibility, and profile editing begin in Milestone 2.",
                )
            }
        }
    }
}

@Composable
private fun HomeFoundationScreen(
    state: HealthUiState,
    onRetry: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            AevoraMark(color = MaterialTheme.colorScheme.onBackground, modifier = Modifier.size(28.dp))
            Column {
                Text("AEVORA", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.onBackground)
                Text("Beyond Connection.", style = MaterialTheme.typography.labelMedium, color = ChampagneGold)
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
        Text("Backend Connectivity", style = MaterialTheme.typography.titleMedium)

        when (state) {
            HealthUiState.Loading -> {
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), color = ChampagneGold, strokeWidth = 2.dp)
                    Text("Checking /api/v1/health...", style = MaterialTheme.typography.bodyMedium)
                }
            }
            is HealthUiState.Error -> {
                Text("Offline or unreachable: ${state.message}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
                Button(
                    onClick = onRetry,
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                ) {
                    Text("Retry")
                }
            }
            is HealthUiState.Success -> {
                val report = state.report
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusLine("API Status", report.status)
                    StatusLine("Milestone", report.milestone)
                    StatusLine("PostgreSQL", report.dependencies.database.status)
                    StatusLine("Redis", report.dependencies.redis.status)
                    StatusLine("Object Storage", report.dependencies.objectStorage.status)
                    StatusLine("Push (FCM)", report.dependencies.pushNotifications.status)
                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = onRetry,
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    ) {
                        Text("Refresh Health")
                    }
                }
            }
        }
    }
}

@Composable
private fun StatusLine(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onBackground)
    }
}

@Composable
private fun FoundationPlaceholderScreen(
    title: String,
    milestone: String,
    description: String,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title, style = MaterialTheme.typography.headlineLarge, color = MaterialTheme.colorScheme.onBackground)
        Text(milestone, style = MaterialTheme.typography.labelMedium, color = ChampagneGold)
        HorizontalDivider(color = MaterialTheme.colorScheme.outline)
        Text(description, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
