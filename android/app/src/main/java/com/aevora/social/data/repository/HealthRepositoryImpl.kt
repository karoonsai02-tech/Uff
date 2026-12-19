package com.aevora.social.data.repository

import com.aevora.social.core.network.AevoraApi
import com.aevora.social.core.network.HealthResponseDto
import com.aevora.social.domain.repository.HealthRepository
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class HealthRepositoryImpl @Inject constructor(
    private val api: AevoraApi,
) : HealthRepository {
    override suspend fun fetchHealth(): Result<HealthResponseDto> =
        runCatching { api.getHealth() }
}
