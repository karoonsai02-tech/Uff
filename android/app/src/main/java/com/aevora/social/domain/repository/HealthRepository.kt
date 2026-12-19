package com.aevora.social.domain.repository

import com.aevora.social.core.network.HealthResponseDto

interface HealthRepository {
    suspend fun fetchHealth(): Result<HealthResponseDto>
}
