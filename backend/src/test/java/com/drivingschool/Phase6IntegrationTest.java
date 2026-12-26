package com.drivingschool;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.drivingschool.entity.Course;
import com.drivingschool.entity.Role;
import com.drivingschool.entity.User;
import com.drivingschool.repository.CourseRepository;
import com.drivingschool.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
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
class Phase6IntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String ownerToken;
    private String staffToken;
    private String assignedInstructorToken;
    private String otherInstructorToken;
    private String learner1Token;
    private String learner2Token;

    private Long learner1Id;
    private Long learner2Id;
    private Long learner3Id;

    @BeforeEach
    void setUp() throws Exception {
        createTestUser("P6 Owner", "p6.owner@driveeaze.test", Role.OWNER);
        createTestUser("P6 Staff", "p6.staff@driveeaze.test", Role.STAFF);
        User instUser1 = createTestUser("P6 Inst 1", "p6.inst1@driveeaze.test", Role.INSTRUCTOR);
        createTestUser("P6 Inst 2", "p6.inst2@driveeaze.test", Role.INSTRUCTOR);
        User l1User = createTestUser("P6 Aarav", "p6.aarav@driveeaze.test", Role.LEARNER);
        User l2User = createTestUser("P6 Diya", "p6.diya@driveeaze.test", Role.LEARNER);
        User l3User = createTestUser("P6 Kabir", "p6.kabir@driveeaze.test", Role.LEARNER);

        ownerToken = login("p6.owner@driveeaze.test");
        staffToken = login("p6.staff@driveeaze.test");
        assignedInstructorToken = login("p6.inst1@driveeaze.test");
        otherInstructorToken = login("p6.inst2@driveeaze.test");
        learner1Token = login("p6.aarav@driveeaze.test");
        learner2Token = login("p6.diya@driveeaze.test");

        Long inst1Id = createInstructor(instUser1.getId(), "P6-I1", "P6 Inst 1", "9600001001", List.of("CAR"));
        LocalDate nextMonday = LocalDate.now().with(TemporalAdjusters.next(DayOfWeek.MONDAY));
        createAvailability(inst1Id, "MONDAY", "06:00", "20:00");
        Long carId = createVehicle("MH66P6001", "Maruti Swift Dual", "CAR");

        learner1Id = createLearner(l1User.getId(), "P6 Aarav", "p6.aarav@driveeaze.test", "9611001001");
        learner2Id = createLearner(l2User.getId(), "P6 Diya", "p6.diya@driveeaze.test", "9611001002");
        learner3Id = createLearner(l3User.getId(), "P6 Kabir", "p6.kabir@driveeaze.test", "9611001003");

        Course carCourse = courseRepository.findAll().stream()
                .filter(c -> "CAR".equalsIgnoreCase(c.getVehicleType()) && c.getTotalLessons() >= 10)
                .findFirst()
                .orElseThrow();
        Long enrollment1Id = createEnrollment(learner1Id, carCourse.getId(), carCourse.getPrice().doubleValue());
        // Assign inst1 to learner1 so inst1 has read access to learner1
        createLesson(learner1Id, enrollment1Id, inst1Id, carId, nextMonday, "08:00");
    }

    @Test
    void licenceCrudValidationStatusAndExpiryQueriesWork() throws Exception {
        LocalDate today = LocalDate.now();

        // Invalid expiry date before issueDate -> 400
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "MH12-BAD-01",
                                "issueDate", today.toString(),
                                "expiryDate", today.minusDays(1).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isBadRequest());

        // Active licence for learner1 (expiry in 120 days -> ACTIVE, auto eligibility = issue + 30 days)
        MvcResult createRes = mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "mh12p60001",
                                "issueDate", today.minusDays(45).toString(),
                                "expiryDate", today.plusDays(120).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.licenceNumber", is("MH12P60001")))
                .andExpect(jsonPath("$.status", is("ACTIVE")))
                .andExpect(jsonPath("$.eligibleForTest", is(true)))
                .andExpect(jsonPath("$.eligibilityDate", is(today.minusDays(15).toString())))
                .andReturn();

        Long l1LicenceId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate licence number -> 409; duplicate active licence for same learner -> 409
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner2Id,
                                "licenceNumber", "MH12P60001",
                                "issueDate", today.minusDays(10).toString(),
                                "expiryDate", today.plusDays(100).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "MH12P60009",
                                "issueDate", today.minusDays(10).toString(),
                                "expiryDate", today.plusDays(100).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isConflict());

        // Expiring in 5 days for learner2 -> EXPIRING, appears in both 30-day & 7-day queries
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner2Id,
                                "licenceNumber", "MH12P60002",
                                "issueDate", today.minusDays(150).toString(),
                                "expiryDate", today.plusDays(5).toString(),
                                "licenceType", "BOTH"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("EXPIRING")));

        // Expired licence for learner3 -> EXPIRED, appears in /expired
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner3Id,
                                "licenceNumber", "MH12P60003",
                                "issueDate", today.minusDays(200).toString(),
                                "expiryDate", today.minusDays(3).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status", is("EXPIRED")));

        mockMvc.perform(get("/api/licences/expiring").param("days", "30")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].licenceNumber", hasItem("MH12P60002")));

        mockMvc.perform(get("/api/licences/expiring").param("days", "7")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].licenceNumber", hasItem("MH12P60002")));

        mockMvc.perform(get("/api/licences/expired")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].licenceNumber", hasItem("MH12P60003")));

        // Update learner1 licence expiry via PUT and status via PATCH
        mockMvc.perform(put("/api/licences/" + l1LicenceId)
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "licenceNumber", "MH12P60001",
                                "issueDate", today.minusDays(45).toString(),
                                "expiryDate", today.plusDays(150).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.daysUntilExpiry", is(150)));
    }

    @Test
    void rtoTestEligibilityMultipleAttemptsResultsAuthorizationAndLogbookIntegrationWork() throws Exception {
        LocalDate today = LocalDate.now();

        // Learner2 has licence issued 5 days ago -> not eligible yet -> booking rejected (400)
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner2Id,
                                "licenceNumber", "MH12WAIT01",
                                "issueDate", today.minusDays(5).toString(),
                                "expiryDate", today.plusDays(150).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.eligibleForTest", is(false)));

        mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner2Id,
                                "testDate", today.plusDays(5).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune RTO"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Learner is not yet eligible for the driving test.")));

        // Learner3 has expired licence -> booking rejected (400)
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner3Id,
                                "licenceNumber", "MH12EXP01",
                                "issueDate", today.minusDays(180).toString(),
                                "expiryDate", today.minusDays(1).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner3Id,
                                "testDate", today.plusDays(3).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune RTO"
                        ))))
                .andExpect(status().isBadRequest());

        // Learner1 eligible CAR licence -> mismatched TWO_WHEELER_TEST rejected (400)
        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "MH12ELIG01",
                                "issueDate", today.minusDays(40).toString(),
                                "expiryDate", today.plusDays(120).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "testDate", today.plusDays(2).toString(),
                                "testTime", "10:00:00",
                                "testType", "TWO_WHEELER_TEST",
                                "testCenter", "Pune RTO"
                        ))))
                .andExpect(status().isBadRequest());

        // Valid Attempt 1 booking succeeds
        MvcResult test1Res = mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "testDate", today.plusDays(2).toString(),
                                "testTime", "10:00:00",
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO",
                                "bookingReference", "RTO-BK-101"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptNumber", is(1)))
                .andExpect(jsonPath("$.status", is("BOOKED")))
                .andExpect(jsonPath("$.result", is("PENDING")))
                .andReturn();

        Long test1Id = objectMapper.readTree(test1Res.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate same date/time active booking -> 409
        mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "testDate", today.plusDays(2).toString(),
                                "testTime", "10:00:00",
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO"
                        ))))
                .andExpect(status().isConflict());

        // Cannot record result while BOOKED -> 400
        mockMvc.perform(patch("/api/rto-tests/" + test1Id + "/result")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"PASSED\"}"))
                .andExpect(status().isBadRequest());

        // Mark Attempt 1 COMPLETED -> record FAILED with recommendedAdditionalLessons=3
        mockMvc.perform(put("/api/rto-tests/" + test1Id)
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "testDate", today.plusDays(2).toString(),
                                "testTime", "10:00:00",
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO",
                                "status", "COMPLETED"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("COMPLETED")));

        mockMvc.perform(patch("/api/rto-tests/" + test1Id + "/result")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"FAILED\",\"recommendedAdditionalLessons\":3,\"notes\":\"Practice parallel parking\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result", is("FAILED")))
                .andExpect(jsonPath("$.recommendedAdditionalLessons", is(3)));

        // Completed test cannot be edited -> 400
        mockMvc.perform(put("/api/rto-tests/" + test1Id)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "testDate", today.plusDays(4).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO"
                        ))))
                .andExpect(status().isBadRequest());

        // Book Attempt 2 (auto attemptNumber=2), test cancel rule + Attempt 3 PASSED
        MvcResult test2Res = mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "testDate", today.plusDays(10).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptNumber", is(2)))
                .andReturn();

        Long test2Id = objectMapper.readTree(test2Res.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/rto-tests/" + test2Id + "/cancel")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CANCELLED")));

        // Cancelled test cannot receive result -> 400
        mockMvc.perform(patch("/api/rto-tests/" + test2Id + "/result")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"PASSED\"}"))
                .andExpect(status().isBadRequest());

        // Attempt 3 booked -> COMPLETED -> PASSED
        MvcResult test3Res = mockMvc.perform(post("/api/rto-tests")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "testDate", today.plusDays(15).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.attemptNumber", is(3)))
                .andReturn();

        Long test3Id = objectMapper.readTree(test3Res.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/rto-tests/" + test3Id)
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "testDate", today.plusDays(15).toString(),
                                "testType", "CAR_DRIVING_TEST",
                                "testCenter", "Pune Central RTO",
                                "status", "COMPLETED"
                        ))))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/rto-tests/" + test3Id + "/result")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"result\":\"PASSED\",\"notes\":\"Passed smoothly\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result", is("PASSED")));

        // Authorization checks:
        // Learner1 views own licence & tests & logbook; blocked from creating licence or reading Learner2
        mockMvc.perform(get("/api/learners/" + learner1Id + "/licence-status")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasLicence", is(true)))
                .andExpect(jsonPath("$.totalAttempts", is(3)))
                .andExpect(jsonPath("$.drivingTestPassed", is(true)));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/licence")
                        .header("Authorization", "Bearer " + learner2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/learners/" + learner1Id + "/rto-tests")
                        .header("Authorization", "Bearer " + assignedInstructorToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/rto-tests")
                        .header("Authorization", "Bearer " + otherInstructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/licences")
                        .header("Authorization", "Bearer " + assignedInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learner1Id,
                                "licenceNumber", "MH12UNAUTH01",
                                "issueDate", today.minusDays(10).toString(),
                                "expiryDate", today.plusDays(90).toString(),
                                "licenceType", "LEARNER_CAR"
                        ))))
                .andExpect(status().isForbidden());

        // Dashboard filter APIs & Logbook integration verification
        mockMvc.perform(get("/api/rto-tests/failed")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(test1Id.intValue())));

        mockMvc.perform(get("/api/rto-tests/passed")
                        .header("Authorization", "Bearer " + ownerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(test3Id.intValue())));

        mockMvc.perform(get("/api/learners/" + learner1Id + "/logbook")
                        .header("Authorization", "Bearer " + learner1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.licence.licenceNumber", is("MH12ELIG01")))
                .andExpect(jsonPath("$.rtoTests", hasSize(3)))
                .andExpect(jsonPath("$.timeline[*].eventType", hasItem("LICENCE_ISSUED")))
                .andExpect(jsonPath("$.timeline[*].eventType", hasItem("RTO_TEST")));
    }

    private User createTestUser(String fullName, String email, Role role) {
        User user = new User();
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPhone("9700000" + Math.abs(email.hashCode() % 1000));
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

    private Long createInstructor(Long userId, String code, String name, String phone, List<String> skills)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/instructors")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "employeeCode", code,
                                "fullName", name,
                                "phone", phone,
                                "experienceYears", 5,
                                "preferredShift", "MORNING",
                                "skills", skills
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private void createAvailability(Long instructorId, String day, String start, String end) throws Exception {
        mockMvc.perform(post("/api/instructors/" + instructorId + "/availability")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dayOfWeek", day,
                                "startTime", start,
                                "endTime", end
                        ))))
                .andExpect(status().isCreated());
    }

    private Long createVehicle(String number, String model, String type) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/vehicles")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "vehicleNumber", number,
                                "model", model,
                                "vehicleType", type,
                                "fuelType", "PETROL"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long createLearner(Long userId, String name, String email, String phone) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/learners")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", userId,
                                "fullName", name,
                                "email", email,
                                "phone", phone,
                                "vehiclePreference", "CAR",
                                "pickupLocation", "MG Road"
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

    private void createLesson(
            Long learnerId,
            Long enrollmentId,
            Long instructorId,
            Long vehicleId,
            LocalDate date,
            String startTime
    ) throws Exception {
        mockMvc.perform(post("/api/lessons")
                        .header("Authorization", "Bearer " + ownerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "learnerId", learnerId,
                                "enrollmentId", enrollmentId,
                                "instructorId", instructorId,
                                "vehicleId", vehicleId,
                                "lessonDate", date.toString(),
                                "startTime", startTime,
                                "pickupRequired", false
                        ))))
                .andExpect(status().isCreated());
    }
}
