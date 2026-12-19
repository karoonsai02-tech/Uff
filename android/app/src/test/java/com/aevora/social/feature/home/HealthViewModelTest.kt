package com.aevora.social.feature.home

import com.aevora.social.core.network.DependencyHealthDto
import com.aevora.social.core.network.HealthDependenciesDto
import com.aevora.social.core.network.HealthResponseDto
import com.aevora.social.domain.repository.HealthRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class HealthViewModelTest {
    private val dispatcher = StandardTestDispatcher()

    @Before
    fun setUp() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun emitsSuccessWhenApiReturnsHealthReport() = runTest(dispatcher) {
        val sample = HealthResponseDto(
            status = "degraded",
            service = "aevora-api",
            milestone = "M1-foundation",
            environment = "test",
            timestamp = "2026-12-19T12:00:00Z",
            uptimeSeconds = 42,
            dependencies = HealthDependenciesDto(
                database = DependencyHealthDto("unconfigured"),
                redis = DependencyHealthDto("unconfigured"),
                objectStorage = DependencyHealthDto("unconfigured"),
                pushNotifications = DependencyHealthDto("unconfigured"),
            ),
        )
        val fakeRepo = object : HealthRepository {
            override suspend fun fetchHealth(): Result<HealthResponseDto> = Result.success(sample)
        }

        val viewModel = HealthViewModel(fakeRepo)
        advanceUntilIdle()

        val state = viewModel.state.value
        assertTrue(state is HealthUiState.Success)
        assertEquals("aevora-api", (state as HealthUiState.Success).report.service)
    }

    @Test
    fun emitsErrorWhenApiFails() = runTest(dispatcher) {
        val fakeRepo = object : HealthRepository {
            override suspend fun fetchHealth(): Result<HealthResponseDto> =
                Result.failure(IllegalStateException("Network unreachable"))
        }

        val viewModel = HealthViewModel(fakeRepo)
        advanceUntilIdle()

        val state = viewModel.state.value
        assertTrue(state is HealthUiState.Error)
        assertEquals("Network unreachable", (state as HealthUiState.Error).message)
    }
}
