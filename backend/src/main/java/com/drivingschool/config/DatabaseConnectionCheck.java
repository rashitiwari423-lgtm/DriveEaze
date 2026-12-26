package com.drivingschool.config;

import java.sql.Connection;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Verifies MySQL datasource connectivity at startup.
 */
@Configuration
public class DatabaseConnectionCheck {

    private static final Logger log = LoggerFactory.getLogger(DatabaseConnectionCheck.class);

    @Bean
    ApplicationRunner verifyDatabaseConnection(DataSource dataSource) {
        return args -> {
            try (Connection connection = dataSource.getConnection()) {
                if (connection.isValid(5)) {
                    log.info("MySQL connection verified successfully for database: {}", connection.getCatalog());
                } else {
                    log.warn("MySQL connection validation returned false.");
                }
            }
        };
    }
}
