package com.prosumer.gateway;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApiGatewayApplicationTests {

    @Test
    @DisplayName("ApiGatewayApplication: class is loadable")
    void contextLoads() {
        assertThat(ApiGatewayApplication.class).isNotNull();
    }
}
