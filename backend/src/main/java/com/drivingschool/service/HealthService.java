package com.drivingschool.service;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Checks core application and database readiness for health-check endpoints.
 */
@Service
public class HealthService {

    private static final Logger log = LoggerFactory.getLogger(HealthService.class);
    private final DataSource dataSource;

    public HealthService(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /**
     * Verifies connectivity to the configured MySQL DataSource.
     *
     * @return {@code true} if a connection executes {@code SELECT 1} successfully, {@code false} otherwise
     */
    public boolean isDatabaseReachable() {
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement("SELECT 1");
             ResultSet resultSet = statement.executeQuery()) {
            return resultSet.next();
        } catch (SQLException ex) {
            log.warn("Database connectivity check failed: {}", ex.getMessage());
            return false;
        }
    }
}
