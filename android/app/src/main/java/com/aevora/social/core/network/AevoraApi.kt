package com.aevora.social.core.network

import retrofit2.http.GET

interface AevoraApi {
    @GET("health")
    suspend fun getHealth(): HealthResponseDto
}
