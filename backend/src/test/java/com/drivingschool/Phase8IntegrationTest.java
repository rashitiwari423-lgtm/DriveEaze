package com.drivingschool;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.ProgressShareLink;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.ProgressShareLinkRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import org.junit.jupiter.api.Assertions;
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
class Phase8IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private ProgressShareLinkRepository shareLinkRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String instructorToken;
    private String learner1Token;
    private String learner2Token;

    private Long learner1Id;
    private Long enrollment1Id;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P8 Owner", "p8.owner@driveeaze.test", Role.OWNER);
        createTestUser("P8 Staff", "p8.staff@driveeaze.test", Role.STAFF);
        createTestUser("P8 Inst", "p8.inst@driveeaze.test", Role.INSTRUCTOR);
        User l1User = createTestUser("P8 Asha", "p8.asha@driveeaze.test", Role.LEARNER);
        createTestUser("P8 Dev", "p8.dev@driveeaze.test", Role.LEARNER);

        ownerToken = login("p8.owner@driveeaze.test");
        staffToken = login("p8.staff@driveeaze.test");
        instructorToken = login("p8.inst@driveeaze.test");
        learner1Token = login("p8.asha@driveeaze.test");
        learner2Token = login("p8.dev@driveeaze.test");

        learner1Id = createLearner(l1User.getId());
        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getPrice().doubleValue() == 7500.0)
                .findFirst()
                .orElseThrow();
        enrollment1Id = createEnrollment(learner1Id, carCourse.getId(), 7500.0);

        // Add private licence + payment data so we verify public endpoint NEVER leaks them
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "MH12SECRET999",
                                "issueDate", LocalDate.now().minusDays(40).toString(),
                                "expiryDate", LocalDate.now().plusDays(120).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "enrollmentId", enrollment1Id,
                                "amount", 3000,
                                "paymentMethod", "UPI",
                                "paymentType", "COURSE_FEE",
                                "transactionReference", "UPI-SECRET-888"
                        ))))
                .andExpect(status().isCreated());
    }

    @Test
    void generatePublicAccessDataSecurityRevokeRegenerateExpiryAndAuthorizationWork() throws Exception {
        // Unauthorized learner & instructor blocked from generating share link
        mockMvc.perform(post("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        // Learner1 generates own link
        MvcResult createRes = mockMvc.perform(post("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + learner1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"expiryDays\": 7}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message", is("Progress sharing link created")))
                .andExpect(jsonPath("$.token", notNullValue()))
                .andExpect(jsonPath("$.active", is(true)))
                .andReturn();

        String token1 = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("token").asText();
        Assertions.assertTrue(token1.length() >= 32);
        Assertions.assertFalse(token1.toLowerCase().contains("learner"));
        Assertions.assertFalse(token1.toLowerCase().contains("asha"));
        Assertions.assertFalse(token1.contains("9888001001"));

        // Public access works WITHOUT login & excludes all private fields
        MvcResult pubRes = mockMvc.perform(get("/api/shared/progress/" + token1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.learnerName", is("P8 Asha")))
                .andExpect(jsonPath("$.courseName", is("Car Learner")))
                .andExpect(jsonPath("$.totalLessons", is(20)))
                .andExpect(jsonPath("$.completedLessons", is(0)))
                .andExpect(jsonPath("$.remainingLessons", is(20)))
                .andReturn();

        String pubBody = pubRes.getResponse().getContentAsString();
        Assertions.assertFalse(pubBody.contains("9888001001"));
        Assertions.assertFalse(pubBody.contains("p8.asha@driveeaze.test"));
        Assertions.assertFalse(pubBody.contains("Secret Home Street"));
        Assertions.assertFalse(pubBody.contains("9999888877"));
        Assertions.assertFalse(pubBody.contains("MH12SECRET999"));
        Assertions.assertFalse(pubBody.contains("UPI-SECRET-888"));
        Assertions.assertFalse(pubBody.contains("3000"));
        Assertions.assertFalse(pubBody.contains("7500"));

        // View count incremented and current link visible to owner/learner
        mockMvc.perform(get("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.viewCount", is(1)))
                .andExpect(jsonPath("$.shareUrl", is("/shared/progress/" + token1)));

        // Unknown token -> 404 safe message
        mockMvc.perform(get("/api/shared/progress/non-existent-random-token"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message", is("This progress link is no longer available.")));

        // Regenerate link -> old token stops (410), new token works, only 1 active link exists
        MvcResult regenRes = mockMvc.perform(post("/api/learners/" + learner1Id + "/progress-share/regenerate")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(true)))
                .andReturn();

        Long link2Id = objectMapper.readTree(regenRes.getResponse().getContentAsString()).get("id").asLong();
        String token2 = objectMapper.readTree(regenRes.getResponse().getContentAsString()).get("token").asText();
        Assertions.assertNotEquals(token1, token2);
        Assertions.assertEquals(1, shareLinkRepository.findByLearnerIdAndActiveTrue(learner1Id).size());

        mockMvc.perform(get("/api/shared/progress/" + token1))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.message", is("This progress link is no longer available.")));

        mockMvc.perform(get("/api/shared/progress/" + token2))
                .andExpect(status().isOk());

        // Unauthorized learner cannot revoke; owning learner can revoke -> stops working
        mockMvc.perform(patch("/api/progress-share/" + link2Id + "/revoke")
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/progress-share/" + link2Id + "/revoke")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message", is("Progress sharing link revoked")));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active", is(false)))
                .andExpect(jsonPath("$.shareUrl", nullValue()));

        mockMvc.perform(get("/api/shared/progress/" + token2))
                .andExpect(status().isGone());

        // Expired token rejected with 410 Gone
        MvcResult expCreateRes = mockMvc.perform(post("/api/learners/" + learner1Id + "/progress-share")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isCreated())
                .andReturn();
        Long expLinkId = objectMapper.readTree(expCreateRes.getResponse().getContentAsString()).get("id").asLong();
        String expToken = objectMapper.readTree(expCreateRes.getResponse().getContentAsString()).get("token").asText();

        ProgressShareLink entity = shareLinkRepository.findById(expLinkId).orElseThrow();
        entity.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        shareLinkRepository.saveAndFlush(entity);

        mockMvc.perform(get("/api/shared/progress/" + expToken))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.message", is("This progress link is no longer available.")));
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("988800" + Math.abs(email.hashCode() % 10000));
        user.setPasswordHash(passwordEncoder.encode("Password@123"));
        user.setRole(role);
        user.setActive(true);
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "Password@123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private Long createLearner(Long userId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", "P8 Asha",
                                "email", "p8.asha@driveeaze.test",
                                "phone", "9888001001",
                                "address", "Secret Home Street 42",
                                "emergencyContact", "9999888877",
                                "vehiclePreference", "CAR"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createEnrollment(Long learnerId, Long courseId, double agreedFee) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/enrollments")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "courseId", courseId,
                                "agreedFee", agreedFee,
                                "startDate", LocalDate.now().toString()
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }
}
