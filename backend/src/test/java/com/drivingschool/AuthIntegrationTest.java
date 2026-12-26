package com.drivingschool;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;

    @BeforeEach
    void setUp() throws Exception {
        User testOwner = new User();
        testOwner.setFullName("Test Owner");
        testOwner.setEmail("junit.owner@driveeaze.test");
        testOwner.setPasswordHash(passwordEncoder.encode("SecretPass123!"));
        testOwner.setRole(Role.OWNER);
        testOwner.setActive(true);
        userRepository.save(testOwner);

        ownerToken = loginAndGetToken("junit.owner@driveeaze.test", "SecretPass123!");
    }

    @Test
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")))
                .andExpect(jsonPath("$.service", is("DriveEaze Backend")));
    }

    @Test
    void ownerCanRegisterAndAuthenticateAllFourRolesAndRejectDuplicateEmail() throws Exception {
        registerAs(ownerToken, "Test Staff", "junit.staff@driveeaze.test", "StaffPass123!", "STAFF")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role", is("STAFF")))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        registerAs(ownerToken, "Test Instructor", "junit.instructor@driveeaze.test", "InstPass123!", "INSTRUCTOR")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role", is("INSTRUCTOR")));

        registerAs(ownerToken, "Test Learner", "junit.learner@driveeaze.test", "LearnerPass123!", "LEARNER")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role", is("LEARNER")));

        // Duplicate email must fail with 409 Conflict
        registerAs(ownerToken, "Duplicate Learner", "junit.learner@driveeaze.test", "LearnerPass123!", "LEARNER")
                .andExpect(status().isConflict());

        String staffToken = loginAndGetToken("junit.staff@driveeaze.test", "StaffPass123!");
        String instructorToken = loginAndGetToken("junit.instructor@driveeaze.test", "InstPass123!");
        String learnerToken = loginAndGetToken("junit.learner@driveeaze.test", "LearnerPass123!");

        // Staff cannot create OWNER accounts
        registerAs(staffToken, "Rogue Owner", "rogue.owner@driveeaze.test", "RoguePass123!", "OWNER")
                .andExpect(status().isForbidden());

        // /api/auth/me returns safe user profile
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email", is("junit.learner@driveeaze.test")))
                .andExpect(jsonPath("$.role", is("LEARNER")))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // Role enforcement across backend endpoints
        mockMvc.perform(get("/api/admin/status").header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/status").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/staff/status").header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/instructor/status").header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/learner/status").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk());
    }

    @Test
    void invalidLoginAndMissingOrInvalidTokenReturn401() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "junit.owner@driveeaze.test",
                                "password", "WrongPassword!"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", is("Invalid email or password")));

        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void storedPasswordIsBcryptHashed() {
        User saved = userRepository.findByEmailIgnoreCase("junit.owner@driveeaze.test").orElseThrow();
        org.junit.jupiter.api.Assertions.assertNotEquals("SecretPass123!", saved.getPasswordHash());
        org.junit.jupiter.api.Assertions.assertTrue(saved.getPasswordHash().startsWith("$2"));
        org.junit.jupiter.api.Assertions.assertTrue(
                passwordEncoder.matches("SecretPass123!", saved.getPasswordHash())
        );
    }

    @Test
    void publicSignupAlwaysCreatesLearnerAndRejectsDuplicateAndInvalid() throws Exception {
        // 1. Invalid input -> 400
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "",
                                "email", "not-an-email",
                                "phone", "",
                                "password", "123"
                        ))))
                .andExpect(status().isBadRequest());

        // 2. Valid public signup (even if caller attempts to inject role=OWNER) -> LEARNER only
        String signupEmail = "junit.signup.learner@driveeaze.test";
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "New Signup Learner",
                                "email", signupEmail,
                                "phone", "9876543211",
                                "password", "LearnerPass123!",
                                "role", "OWNER"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role", is("LEARNER")))
                .andExpect(jsonPath("$.email", is(signupEmail)))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // 3. Duplicate email -> 409 Conflict
        mockMvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate Learner",
                                "email", signupEmail,
                                "phone", "9876543212",
                                "password", "LearnerPass123!"
                        ))))
                .andExpect(status().isConflict());

        // 4. Login with new learner account -> JWT, role LEARNER, linked /api/learners/me works
        String learnerToken = loginAndGetToken(signupEmail, "LearnerPass123!");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("LEARNER")));
        mockMvc.perform(get("/api/learners/me").header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email", is(signupEmail)));

        // 5. Elevated role registration remains blocked for public & learners
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Fake Owner",
                                "email", "fake.owner@driveeaze.test",
                                "phone", "9876543213",
                                "password", "FakePass123!",
                                "role", "OWNER"
                        ))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/register")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Fake Staff",
                                "email", "fake.staff@driveeaze.test",
                                "phone", "9876543214",
                                "password", "FakePass123!",
                                "role", "STAFF"
                        ))))
                .andExpect(status().isForbidden());
    }

    private org.springframework.test.web.servlet.ResultActions registerAs(
            String token,
            String fullName,
            String email,
            String password,
            String role
    ) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of(
                        "fullName", fullName,
                        "email", email,
                        "phone", "9876543210",
                        "password", password,
                        "role", role
                ))));
    }

    private String loginAndGetToken(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", notNullValue()))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.role", not("")))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }
}
